import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { isLowEndDevice } from '../../lib/devicePerf';
import { finishLook, KIT_PIECES, type KitContext, type KitDesign, type KitPiece } from './kitTemplates';
import { AVATAR_TILE as T, paintAvatarAtlas } from './kitAvatarAtlas';
import { createHelmetProtection } from './kitAvatarProtection';
import { avatarFaceGeometry } from './kitAvatarFace';

export type HockeyAvatar = {
  group: THREE.Group;
  updateKit(kit: KitDesign, ctx: KitContext): void;
  animate(tSeconds: number, motionStrength?: number): void;
  focus: Record<KitPiece, { center: THREE.Vector3; radius: number }>;
  /** Eyelids animate on the imported face surface; the asset has no skeletal rig. */
  capabilities: { breathing: true; blink: true; imported: true };
  dispose(): void;
};

let assetPromise: Promise<GLTF> | undefined;
let facePromise: Promise<THREE.Texture> | undefined;
function faceTexture(): Promise<THREE.Texture> {
  if (!facePromise) {
    facePromise = new THREE.TextureLoader().loadAsync('/hockey/kit/player-face-v2.webp').then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false;
      texture.anisotropy = isLowEndDevice() ? 2 : 4;
      return texture;
    });
    void facePromise.catch(() => { facePromise = undefined; });
  }
  return facePromise;
}
function asset(): Promise<GLTF> {
  if (!assetPromise) {
    assetPromise = new GLTFLoader().loadAsync('/hockey/kit/hockey-player.glb');
    void assetPromise.catch(() => { assetPromise = undefined; });
  }
  return assetPromise;
}

type Region = { piece: number; tile: number; left?: boolean };
const STATIC: Region = { piece: -1, tile: 0 };
const TORSO_YAW = .38;

// Cross-sections of the actual mesh (waist, ribs, shoulders) share this axis.
// The helmet is turned and is not a reliable origin for a chest/back print.
function torsoFrame(x: number, y: number, z: number): [number, number] {
  const t = THREE.MathUtils.smoothstep(y, 1.05, 1.5);
  const dx = x - THREE.MathUtils.lerp(-.018, -.026, t);
  const dz = z - THREE.MathUtils.lerp(-.05, -.069, t);
  return [dx * Math.cos(TORSO_YAW) - dz * Math.sin(TORSO_YAW), dx * Math.sin(TORSO_YAW) + dz * Math.cos(TORSO_YAW)];
}

// Calibrated against the imported Tripo master, after its +X front is rotated to +Z.
// These boundaries separate real surfaces; no substitute body geometry is created.
function regionAt(x: number, y: number, z: number): Region {
  // The shaft slopes towards the player at its blade. It is in front of the glove.
  const stickX = -.328 - y * .084;
  if (y < 1.45 && x < -.29 && (Math.abs(x - stickX) < (y > 1.14 ? .05 : .024) && z > (y > 1.14 ? .21 : .14) || y < .17 && x < -.32)) return { piece: 6, tile: T.stick };
  if (y > 1.765 || y > 1.69 && (Math.abs(x) > .083 || z < -.015)) return { piece: 3, tile: T.helmet };
  if (y > 1.64 && Math.abs(x) < .135) return STATIC;
  if (y < .085) return STATIC; // steel runners and holders
  if (y < .295) return { piece: 5, tile: T.skates, left: x < 0 };
  if (y < .68) return { piece: 2, tile: T.socks, left: x < 0 };
  if (x < -.33 && y < 1.135 || (x > .29 || x > .245 && z > -.035) && y < 1.055) return { piece: 4, tile: T.gloves, left: x < 0 };
  if (y < .975) return { piece: 1, tile: z > -.02 ? T.pantsFront : T.pantsBack };
  const [across, depth] = torsoFrame(x, y, z);
  const shoulderEdge = y > 1.42 ? .215 : y > 1.27 ? .235 : .23;
  if (Math.abs(across) > shoulderEdge) return { piece: 0, tile: T.sleeve, left: x < 0 };
  return { piece: 0, tile: depth > 0 ? T.front : T.back };
}

const shaderDeclarations = /* glsl */`
  attribute float kitPiece;
  varying vec3 vAvatarPosition;
  uniform float avatarTime;
  uniform float avatarBlink;
  uniform float avatarMotion;
  struct AvatarPose { vec3 point; vec3 normal; };
  vec3 turn(vec3 v,vec3 axis,float angle) {
    float c=cos(angle),s=sin(angle);
    return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);
  }
  vec3 alignBone(vec3 v,vec3 from,vec3 to) {
    vec3 a=normalize(from),b=normalize(to),axis=cross(a,b);
    return v+cross(axis,v)+cross(axis,cross(axis,v))/max(.001,1.+dot(a,b));
  }
  AvatarPose blendPose(AvatarPose a,AvatarPose b,float weight) {
    return AvatarPose(mix(a.point,b.point,weight),normalize(mix(a.normal,b.normal,weight)));
  }
  AvatarPose turnPose(AvatarPose p,vec3 pivot,vec3 axis,float angle) {
    return AvatarPose(pivot+turn(p.point-pivot,axis,angle),turn(p.normal,axis,angle));
  }
  AvatarPose bodyPose(vec3 p,vec3 n) {
    float sway=sin(avatarTime*.78),yaw=sin(avatarTime*.48)*.035;
    AvatarPose result=AvatarPose(p,n);
    vec3 pelvis=vec3(-.025,.93,-.06),forward=vec3(.3709205,0.,.9286646);
    result=turnPose(result,pelvis,forward,-sway*.020);
    result=turnPose(result,pelvis,vec3(0.,1.,0.),yaw);
    result.point+=vec3(sway*.022,-.012*(.5-.5*cos(avatarTime*1.56)),0.);
    float chest=smoothstep(.94,1.25,p.y)*(1.-smoothstep(1.49,1.65,p.y));
    float breath=sin(avatarTime*1.45);
    result.point+=forward*(dot(p-pelvis,forward)*breath*.025*chest);
    result.point.y+=breath*.0035*smoothstep(.95,1.45,p.y);
    return result;
  }
  // A two-bone solve keeps each boot and the glove gripping the stick anchored.
  // Bone lengths stay fixed; only the smooth joint transition is skin blended.
  vec3 solveJoint(vec3 start,vec3 end,vec3 restStart,vec3 restJoint,vec3 restEnd) {
    float upper=length(restJoint-restStart),lower=length(restEnd-restJoint);
    vec3 direction=normalize(end-start);
    float distance=min(length(end-start),upper+lower-.0001);
    float along=(upper*upper-lower*lower+distance*distance)/(2.*distance);
    float height=sqrt(max(0.,upper*upper-along*along));
    vec3 bend=restJoint-restStart;
    bend=normalize(bend-direction*dot(bend,direction));
    return start+direction*along+bend*height;
  }
  AvatarPose legPose(vec3 p,vec3 n,float side) {
    vec3 hip=vec3(side<0.?-.155:.155,.93,-.075);
    vec3 knee=vec3(side<0.?-.16:.16,.575,-.035);
    vec3 ankle=vec3(side<0.?-.165:.17,.295,-.115);
    vec3 movedHip=bodyPose(hip,n).point;
    vec3 movedKnee=solveJoint(movedHip,ankle,hip,knee,ankle);
    AvatarPose thigh=AvatarPose(movedHip+alignBone(p-hip,knee-hip,movedKnee-movedHip),alignBone(n,knee-hip,movedKnee-movedHip));
    AvatarPose shin=AvatarPose(ankle+alignBone(p-ankle,knee-ankle,movedKnee-ankle),alignBone(n,knee-ankle,movedKnee-ankle));
    AvatarPose result=blendPose(shin,thigh,smoothstep(.515,.64,p.y));
    result=blendPose(AvatarPose(p,n),result,smoothstep(.295,.37,p.y));
    return blendPose(result,bodyPose(p,n),smoothstep(.83,.98,p.y));
  }
  AvatarPose holdingArm(vec3 p,vec3 n) {
    vec3 shoulder=vec3(-.225,1.49,.015),elbow=vec3(-.33,1.265,.075),wrist=vec3(-.415,1.03,.19);
    vec3 movedShoulder=bodyPose(shoulder,n).point;
    vec3 movedElbow=solveJoint(movedShoulder,wrist,shoulder,elbow,wrist);
    AvatarPose upper=AvatarPose(movedShoulder+alignBone(p-shoulder,elbow-shoulder,movedElbow-movedShoulder),alignBone(n,elbow-shoulder,movedElbow-movedShoulder));
    AvatarPose lower=AvatarPose(wrist+alignBone(p-wrist,elbow-wrist,movedElbow-wrist),alignBone(n,elbow-wrist,movedElbow-wrist));
    AvatarPose result=blendPose(lower,upper,smoothstep(1.205,1.31,p.y));
    return blendPose(AvatarPose(p,n),result,smoothstep(1.065,1.14,p.y));
  }
  AvatarPose freeArm(vec3 p,vec3 n) {
    vec3 across=vec3(.9286646,0.,-.3709205),forward=vec3(.3709205,0.,.9286646);
    AvatarPose result=AvatarPose(p,n);
    result=turnPose(result,vec3(.325,.975,-.095),forward,sin(avatarTime*1.34)*.065*(1.-smoothstep(.94,1.015,p.y)));
    // Every few breaths the player loosens his free glove and bends the elbow.
    // A smooth envelope makes a gesture, rather than a mechanical pendulum.
    float phase=mod(avatarTime,11.7);
    float gesture=smoothstep(2.1,3.3,phase)*(1.-smoothstep(4.5,6.2,phase));
    result=turnPose(result,vec3(.27,1.235,-.165),across,(sin(avatarTime*.95)*.085+gesture*.23)*(1.-smoothstep(1.17,1.29,p.y)));
    result=turnPose(result,vec3(.205,1.49,-.15),forward,sin(avatarTime*.72)*.055);
    result=turnPose(result,vec3(.205,1.49,-.15),across,sin(avatarTime*.59)*.045);
    return bodyPose(result.point,result.normal);
  }
  void poseAvatar(vec3 p,vec3 n,out vec3 posed,out vec3 normal) {
    AvatarPose result=AvatarPose(p,n);
    bool anchoredStick=p.y<1.45 && p.x<-.29 && abs(p.x-(-.328-p.y*.084))<.05 && p.z>.13;
    bool grippingGlove=kitPiece>3.5 && kitPiece<4.5 && p.x<0.;
    if(kitPiece<5.5 && p.y>.295 && !anchoredStick && !grippingGlove) {
      result=bodyPose(p,n);
      if(p.y<.99) {
        AvatarPose legs=blendPose(legPose(p,n,-1.),legPose(p,n,1.),smoothstep(-.04,.02,p.x));
        result=blendPose(legs,result,smoothstep(.94,.99,p.y));
      }
      float across=dot(p.xz-vec2(-.025,-.06),vec2(.9286646,-.3709205));
      float armWeight=smoothstep(.165,.255,abs(across))*(1.-smoothstep(1.49,1.60,p.y))*smoothstep(.79,.89,p.y);
      if(armWeight>.001) {
        AvatarPose arm;
        if(across<0.) arm=holdingArm(p,n); else arm=freeArm(p,n);
        result=blendPose(result,arm,armWeight);
      }
      float head=smoothstep(1.575,1.70,p.y);
      if(head>.001) {
        AvatarPose headPose=AvatarPose(p,n);
        float glancePhase=mod(avatarTime+4.2,15.3);
        float glance=smoothstep(5.0,6.5,glancePhase)*(1.-smoothstep(8.0,10.0,glancePhase));
        headPose=turnPose(headPose,vec3(-.025,1.62,-.055),vec3(0.,1.,0.),sin(avatarTime*.52)*.065+glance*.13);
        headPose=turnPose(headPose,vec3(-.025,1.62,-.055),vec3(.9286646,0.,-.3709205),sin(avatarTime*.83)*.027);
        result=blendPose(result,bodyPose(headPose.point,headPose.normal),head);
      }
    }
    posed=mix(p,result.point,avatarMotion);normal=normalize(mix(n,result.normal,avatarMotion));
  }
`;
const fragmentDeclarations = /* glsl */`
  varying vec3 vAvatarPosition;
  uniform float avatarBlink;
  uniform sampler2D kitAtlas;
  uniform sampler2D avatarFace;
  uniform float kitRoughness[7];
  uniform float kitMetalness[7];
  vec2 faceUv(vec3 p) {
    float across=dot(p.xz-vec2(.02785,.066),vec2(.9286646,-.3709205));
    return vec2(across/.175+.5,(1.798-p.y)/.151);
  }
  float faceMask(vec3 p) {
    vec2 uv=faceUv(p);
    float depth=dot(p.xz,vec2(.3709205,.9286646));
    return smoothstep(.024,.053,depth)*(1.-smoothstep(.405,.50,abs(uv.x-.5)))
      *smoothstep(1.639,1.655,p.y)*(1.-smoothstep(1.771,1.779,p.y));
  }
  vec2 torsoFrame(vec3 p) {
    float t=smoothstep(1.05,1.5,p.y);
    vec2 d=p.xz-mix(vec2(-.018,-.05),vec2(-.026,-.069),t);
    return vec2(dot(d,vec2(.9286646,-.3709205)),dot(d,vec2(.3709205,.9286646)));
  }
  // Continuous fragment-space masks avoid jagged borders through large triangles.
  vec3 avatarRegion(vec3 p) {
    float x=p.x, y=p.y, z=p.z;
    if (y<1.45 && x<-.29 && (abs(x-(-.328-y*.084))<(y>1.14?.05:.024) && z>(y>1.14?.21:.14) || y<.17 && x<-.32)) return vec3(6.,9.,0.);
    if (y>1.765 || y>1.69 && (abs(x)>.083 || z<-.015)) return vec3(3.,6.,0.);
    if (y>1.64 && abs(x)<.135) return vec3(-1.,0.,0.);
    if (y<.085) return vec3(-1.,0.,0.);
    if (y<.295) return vec3(5.,8.,x<0.?1.:0.);
    if (y<.68) return vec3(2.,3.,x<0.?1.:0.);
    if (x<-.33 && y<1.135 || (x>.29 || x>.245 && z>-.035) && y<1.055) return vec3(4.,7.,x<0.?1.:0.);
    if (y<.975) return vec3(1.,z>-.02?4.:5.,0.);
    vec2 torso=torsoFrame(p);
    float shoulder=.23+.005*smoothstep(1.23,1.32,y)-.02*smoothstep(1.38,1.5,y);
    if (abs(torso.x)>shoulder) return vec3(0.,2.,x<0.?1.:0.);
    return vec3(0.,torso.y>0.?0.:1.,0.);
  }
  vec2 avatarUV(vec3 p, vec3 region) {
    float x=p.x,y=p.y,z=p.z,tile=region.y;
    bool left=region.z>.5;
    if (tile<1.5) {
      float u=torsoFrame(p).x/.5+.5;
      return vec2(tile>.5?1.-u:u,(1.635-y)/.66);
    }
    if (tile<2.5) {
      vec2 shoulder=vec2(left?-.235:.235,1.53), wrist=vec2(left?-.43:.36,left?1.12:1.055);
      vec2 axis=wrist-shoulder, rel=p.xy-shoulder;
      float t=dot(rel,axis)/dot(axis,axis), crossArm=dot(rel,vec2(-axis.y,axis.x))/length(axis);
      return vec2(.25+atan(crossArm,z+.015)/6.2831853,t);
    }
    if (tile<3.5) return vec2(.25+atan(x-(left?-.155:.165),z+.035)/6.2831853,(.68-y)/.385);
    if (tile<5.5) return vec2(tile>4.5?1.-(x+.29)/.58:(x+.29)/.58,(.975-y)/.295);
    if (tile<6.5) return vec2(.25+atan(x,z-.025)/6.2831853,(1.9-y)/.215);
    if (tile<7.5) return vec2(.25+atan(x-(left?-.44:.345),z)/6.2831853,((left?1.135:1.055)-y)/(left?.205:.24));
    if (tile<8.5) return vec2((z+.175)/.34,(.295-y)/.21);
    return vec2((z+.045)/.1,(1.415-y)/1.415);
  }
  vec3 outfitColor(vec3 p,vec3 region) {
    vec2 designUv=avatarUV(p,region);
    float tile=region.y;
    if(abs(tile-2.)<.1 || abs(tile-3.)<.1 || abs(tile-6.)<.1 || abs(tile-7.)<.1) designUv.x=fract(designUv.x);
    designUv=clamp(designUv,vec2(.004),vec2(.996));
    return texture2D(kitAtlas,(vec2(mod(tile,4.),floor(tile/4.))+designUv)/4.).rgb;
  }
  // Calibrated to the real eyes in this master. The skin is sampled from the
  // same face texture and closes over the eye on its existing 3D surface.
  vec3 closeEyelid(vec3 color, vec3 skin, vec3 eye, vec2 radius) {
    vec2 q=(vAvatarPosition.xy-eye.xy)/radius;
    float ellipse=1.-smoothstep(.82,1.08,dot(q,q));
    float front=1.-smoothstep(.023,.04,abs(vAvatarPosition.z-eye.z));
    float edge=mix(1.25,-1.25,avatarBlink);
    float coverage=smoothstep(edge-.10,edge+.10,q.y)*ellipse*front;
    float creaseY=mix(edge,-.18+.17*q.x*q.x,smoothstep(.82,1.,avatarBlink));
    float crease=(1.-smoothstep(.035,.14,abs(q.y-creaseY)))*.24;
    vec3 lid=skin*(.98+.025*q.y)*(1.-crease);
    return mix(color,lid,coverage);
  }
`;

/** Loads the imported body and PBR maps with a repaired, detailed face. All outfit
 * changes are texture/material updates; the mesh is never rebuilt on a colour click. */
export async function loadHockeyAvatar(kit: KitDesign, ctx: KitContext): Promise<HockeyAvatar> {
  const [source, face] = await Promise.all([asset(), faceTexture()]);
  source.scene.updateMatrixWorld(true);
  const rotated = new THREE.Group();
  const clone = source.scene.clone(true); rotated.add(clone); rotated.rotation.y = -Math.PI / 2;
  rotated.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rotated), size = bounds.getSize(new THREE.Vector3());
  const scale = 1.9 / size.y;
  // The hockey stick widens the bounding box; centre the body using the helmet.
  const headBounds = new THREE.Box3();
  const point = new THREE.Vector3();
  rotated.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (point.y > bounds.max.y - size.y * .07) headBounds.expandByPoint(point);
    }
  });
  const headCenter = headBounds.isEmpty() ? bounds.getCenter(new THREE.Vector3()) : headBounds.getCenter(new THREE.Vector3());
  const normalize = new THREE.Matrix4().makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-headCenter.x, -bounds.min.y, -bounds.getCenter(new THREE.Vector3()).z));
  const group = new THREE.Group(); group.name = 'ImportedHockeyAvatar';
  // Default front/back views face the jersey's anatomical centre, not the
  // generating camera or the player's slightly turned head.
  group.rotation.y = -TORSO_YAW;
  const canvas = document.createElement('canvas');
  const atlasSize = isLowEndDevice() ? 1536 : 2048;
  const atlas = new THREE.CanvasTexture(canvas); atlas.colorSpace = THREE.SRGBColorSpace; atlas.flipY = false;
  atlas.anisotropy = isLowEndDevice() ? 2 : 4; atlas.minFilter = THREE.LinearMipmapLinearFilter;
  const time = { value: 0 }, blink = { value: 0 }, motion = { value: 1 }, roughness = { value: new Float32Array(7) }, metalness = { value: new Float32Array(7) };
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.MeshStandardMaterial>();
  const boxes = KIT_PIECES.map(() => new THREE.Box3());
  rotated.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(normalize, mesh.matrixWorld));
    const positions = geometry.getAttribute('position');
    const pieces = new Float32Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      const region = regionAt(point.x, point.y, point.z);
      pieces[i] = region.piece;
      if (region.piece >= 0) boxes[region.piece].expandByPoint(point);
    }
    geometry.setAttribute('kitPiece', new THREE.BufferAttribute(pieces, 1));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    geometries.add(geometry);
    const originalMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const mapped = originalMaterials.map(original => {
      const material = (original as THREE.MeshStandardMaterial).clone();
      material.name = `Avatar_${original.name}`;
      // The generator's high-frequency normal map is authored for a white outfit.
      // A gentler normal response keeps dark cloth stable at phone resolutions.
      material.normalScale.set(.26, .26);
      material.onBeforeCompile = shader => {
        shader.uniforms.avatarTime = time; shader.uniforms.avatarBlink = blink; shader.uniforms.avatarMotion = motion; shader.uniforms.kitAtlas = { value: atlas };
        shader.uniforms.avatarFace = { value: face };
        shader.uniforms.kitRoughness = roughness; shader.uniforms.kitMetalness = metalness;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${shaderDeclarations}`)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 avatarPosed; poseAvatar(position,objectNormal,avatarPosed,objectNormal);`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed=avatarPosed; vAvatarPosition=position;`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fragmentDeclarations}`)
          .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
            vec3 region = avatarRegion(vAvatarPosition);
            float avatarPiece = region.x, avatarTile = region.y;
            // The generated master baked a thick opaque visor edge into its
            // face. The real protection below replaces that projecting edge.
            float faceAcross=abs(dot(vAvatarPosition.xz-vec2(.02785,.066),vec2(.9286646,-.3709205)));
            float faceDepth=dot(vAvatarPosition.xz,vec2(.3709205,.9286646));
            float faceHeight=clamp((vAvatarPosition.y-1.64)/.142,0.,1.);
            float faceWidth=.026+.055*sin(pow(faceHeight,.48)*3.14159265*.63);
            if(vAvatarPosition.y>1.641 && vAvatarPosition.y<1.782 && faceAcross<faceWidth+.001 && faceDepth>-.013) discard;
            if(vAvatarPosition.y>1.70 && vAvatarPosition.y<1.745 && faceAcross>.065 && faceDepth>.015) {
              avatarPiece=3.;region=vec3(3.,6.,0.);
            }
            // Preserve the actual skin, including the neck and ears at garment boundaries.
            if (vAvatarPosition.y > 1.55 && vAvatarPosition.y < 1.80 && diffuseColor.r > diffuseColor.g * 1.20 && diffuseColor.r > diffuseColor.b * 1.35) avatarPiece = -1.;
            if (avatarPiece > -.5) {
              vec3 p=vAvatarPosition;
              vec3 design=outfitColor(p,region);
              // The arm joins are curved fabric seams, not rectangular texture
              // cuts. Blend only a narrow physical seam at the projection edges.
              if(avatarPiece<.5) {
                vec2 torso=torsoFrame(p);
                float edge=.23+.005*smoothstep(1.23,1.32,p.y)-.02*smoothstep(1.38,1.5,p.y);
                float seam=abs(torso.x)-edge;
                if(abs(seam)<.009) {
                  vec3 body=vec3(0.,torso.y>0.?0.:1.,0.);
                  vec3 sleeve=vec3(0.,2.,p.x<0.?1.:0.);
                  design=mix(outfitColor(p,body),outfitColor(p,sleeve),smoothstep(-.009,.009,seam));
                }
              }
              bool cuffArea=(p.x<-.33 || p.x>.29 || p.x>.245 && p.z>-.035) && (avatarPiece<.5 || abs(avatarPiece-4.)<.1);
              if(cuffArea) {
                float cuff=p.x<0.?1.135:1.055;
                if(abs(p.y-cuff)<.018) {
                  vec3 glove=vec3(4.,7.,p.x<0.?1.:0.);
                  vec3 sleeve=vec3(0.,2.,p.x<0.?1.:0.);
                  design=mix(outfitColor(p,glove),outfitColor(p,sleeve),smoothstep(cuff-.018,cuff+.018,p.y));
                }
              }
              float detail = clamp(dot(diffuseColor.rgb, vec3(.2126,.7152,.0722)) * 1.20, .08, 1.12);
              diffuseColor.rgb = design * detail;
            }
            float skinMask=faceMask(vAvatarPosition);
            if(skinMask>.001) diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(avatarFace,clamp(faceUv(vAvatarPosition),vec2(.001),vec2(.999))).rgb,skinMask);
            if (avatarBlink > .001 && vAvatarPosition.y > 1.73 && vAvatarPosition.y < 1.76 && vAvatarPosition.z > .02) {
              diffuseColor.rgb = closeEyelid(diffuseColor.rgb, texture2D(avatarFace,vec2(.29,.18)).rgb, vec3(-.003,1.747,.078), vec2(.021,.0084));
              diffuseColor.rgb = closeEyelid(diffuseColor.rgb, texture2D(avatarFace,vec2(.71,.18)).rgb, vec3(.0587,1.7473,.0541), vec2(.013,.0076));
            }
          `)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n// Skin uses the real smooth surface, never the outfit's coarse fabric normal.\nif (avatarPiece < -.5 || abs(avatarPiece - 3.) < .1) normal = normalize(mix(nonPerturbedNormal, normal, .35));\nnormal=normalize(mix(normal,nonPerturbedNormal,skinMask));`)
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nif (avatarPiece > -.5) roughnessFactor = kitRoughness[int(avatarPiece + .5)];\nroughnessFactor=mix(roughnessFactor,.78,skinMask);`)
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nif (avatarPiece > -.5) metalnessFactor = kitMetalness[int(avatarPiece + .5)];\nmetalnessFactor=mix(metalnessFactor,0.,skinMask);`);
      };
      material.customProgramCacheKey = () => 'hockey-imported-avatar-v6-face';
      materials.add(material); return material;
    });
    const instance = new THREE.Mesh(geometry, Array.isArray(mesh.material) ? mapped : mapped[0]);
    instance.name = mesh.name; instance.castShadow = false; instance.receiveShadow = false;
    group.add(instance);
  });
  const faceGeometry = avatarFaceGeometry(); geometries.add(faceGeometry);
  const faceMaterial = new THREE.MeshStandardMaterial({ map: face, roughness: .82, metalness: 0 });
  faceMaterial.onBeforeCompile = shader => {
    shader.uniforms.avatarTime = time; shader.uniforms.avatarBlink = blink; shader.uniforms.avatarMotion = motion;
    shader.uniforms.avatarFace = { value: face };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${shaderDeclarations}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 avatarPosed; poseAvatar(position,objectNormal,avatarPosed,objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=avatarPosed;vAvatarPosition=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fragmentDeclarations}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (avatarBlink > .001) {
          diffuseColor.rgb=closeEyelid(diffuseColor.rgb,texture2D(avatarFace,vec2(.29,.18)).rgb,vec3(-.003,1.747,.078),vec2(.021,.0084));
          diffuseColor.rgb=closeEyelid(diffuseColor.rgb,texture2D(avatarFace,vec2(.71,.18)).rgb,vec3(.0587,1.7473,.0541),vec2(.021,.0084));
        }`);
  };
  faceMaterial.customProgramCacheKey = () => 'avatar-face-surface-v1'; materials.add(faceMaterial);
  const faceMesh = new THREE.Mesh(faceGeometry, faceMaterial); faceMesh.name = 'DetailedFace'; group.add(faceMesh);
  const protection = createHelmetProtection(shaderDeclarations, time, blink, motion);
  group.add(protection.group);
  group.updateMatrix();
  const focus = Object.fromEntries(KIT_PIECES.map((piece, i) => {
    const box = boxes[i];
    return [piece, box.isEmpty() ? { center: new THREE.Vector3(0, 1, 0), radius: .65 } : { center: box.getCenter(new THREE.Vector3()).applyMatrix4(group.matrix), radius: Math.max(.13, box.getSize(new THREE.Vector3()).length() * .52) }];
  })) as HockeyAvatar['focus'];
  // The jersey detail view should frame the print, not use the combined arm span.
  focus.jersey = { center: new THREE.Vector3(-.025, 1.31, -.06).applyMatrix4(group.matrix), radius: .43 };
  focus.helmet = { center: new THREE.Vector3(.012, 1.755, .025).applyMatrix4(group.matrix), radius: .18 };
  let disposed = false;
  const result: HockeyAvatar = {
    group, focus, capabilities: { breathing: true, blink: true, imported: true },
    updateKit(next, context) {
      if (disposed) return;
      paintAvatarAtlas(canvas, next, context, atlasSize); atlas.needsUpdate = true;
      protection.update(next.helmet.template);
      KIT_PIECES.forEach((piece, i) => {
        const finish = next[piece].finish, look = finishLook(finish);
        // Cloth, moulded shell, leather and composite have distinct highlights.
        // Purchased finishes still deliberately override the stock material.
        const stockRoughness = [.86, .9, .94, .3, .65, .43, .38][i];
        roughness.value[i] = finish === 'standard' ? stockRoughness : look.roughness;
        metalness.value[i] = finish === 'standard' ? (piece === 'skates' ? .12 : .025) : look.metalness;
      });
    },
    animate(tSeconds, motionStrength = 1) {
      if (disposed) return;
      time.value = Number.isFinite(tSeconds) ? Math.max(0, tSeconds) : 0;
      motion.value = Number.isFinite(motionStrength) ? THREE.MathUtils.clamp(motionStrength, 0, 1) : 1;
      const phase = time.value % 13.1;
      const close = (at: number) => THREE.MathUtils.smoothstep(phase, at, at + .10) * (1 - THREE.MathUtils.smoothstep(phase, at + .15, at + .30));
      blink.value = Math.max(close(3.1), close(7.9), close(8.4));
    },
    dispose() {
      if (disposed) return;
      disposed = true; geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); atlas.dispose(); protection.dispose();
      canvas.width = canvas.height = 1; group.clear();
      // Original PBR maps belong to the cached GLB and are shared by future previews.
    },
  };
  result.updateKit(kit, ctx);
  return result;
}
