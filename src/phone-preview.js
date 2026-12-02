let phonePreviewMode='fit';
function fitPhonePreview(){
 const device=document.querySelector('.device'),stage=document.querySelector('.stage');
 if(!device||!stage||document.querySelector('.workspace').hidden)return;
 const css=getComputedStyle(stage),paddingX=parseFloat(css.paddingLeft)+parseFloat(css.paddingRight),paddingY=parseFloat(css.paddingTop)+parseFloat(css.paddingBottom);
 let reserved=document.querySelector('.studio-head').offsetHeight+paddingY+8;
 for(const selector of ['.stage-title','#runner-strip','.stage-bottom']){
  const el=document.querySelector(selector);if(!el||!el.getClientRects().length)continue;
  const c=getComputedStyle(el);reserved+=el.offsetHeight+parseFloat(c.marginTop)+parseFloat(c.marginBottom);
 }
 const fit=Math.min(1,Math.max(.45,(window.innerHeight-reserved)/872),(stage.clientWidth-paddingX)/410);
 device.style.setProperty('--device-scale',phonePreviewMode==='fit'?fit:1);
 document.querySelectorAll('[data-phone-size]').forEach(b=>{const selected=b.dataset.phoneSize===phonePreviewMode;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected)});
}
document.querySelector('.stage-bottom').insertAdjacentHTML('afterbegin','<div class="phone-size-controls" aria-label="Масштаб телефона"><button type="button" data-phone-size="fit" class="selected" aria-pressed="true">Вписать</button><button type="button" data-phone-size="actual" aria-pressed="false">100%</button></div>');
document.addEventListener('click',e=>{const b=e.target.closest('[data-phone-size]');if(b){phonePreviewMode=b.dataset.phoneSize;fitPhonePreview()}});
window.addEventListener('resize',fitPhonePreview);
const beforePhoneRender=render;
render=function(){beforePhoneRender();requestAnimationFrame(fitPhonePreview)};
new ResizeObserver(fitPhonePreview).observe(document.querySelector('.stage'));
