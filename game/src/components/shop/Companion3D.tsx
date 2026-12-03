import CompanionArt, { type CompanionArtProps } from './CompanionArt';

export type { CompanionAction } from './Companion3DScene';

/** The companion is now brand-style vector art (CompanionArt); the old WebGL scene is no longer loaded. */
export default function Companion3D(props: CompanionArtProps) {
  return <CompanionArt {...props} />;
}
