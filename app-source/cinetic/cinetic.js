
(() => {
  'use strict';
  const API = 'https://mediachafa-beta-ai.nxmollpy.workers.dev';
  const $ = (id) => document.getElementById(id);
  const panel = $('cinetic-panel'), tab = $('cinetic-tab');
  if (!panel || !tab) return;
  const canvas = $('cinetic-canvas'), ctx = canvas?.getContext('2d');
  const messagesNode = $('cinetic-messages');
  const form = $('cinetic-form'), input = $('cinetic-input');
  const sendButton = $('cinetic-send'), modelSelect = $('cinetic-model');
  const statusNode = $('cinetic-status');
  const previewButton = $('cinetic-preview-button'), renderButton = $('cinetic-render-button');
  const projectDownload = $('cinetic-project-download');
  const output = $('cinetic-output'), video = $('cinetic-video'), videoDownload = $('cinetic-video-download');
  let auth = null, initialized = false, busy = false, project = null;
  let messages = [], modelCatalog = [], animationFrame = 0, playbackStart = performance.now();
  let playbackLoop = true, exportMode = false, currentVideoUrl = '';
  const motifs = new Set(['orb','rings','grid','bars','waves','cards','particles']);
  const safeText = (value, max = 140) => String(value ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback;
  const setStatus = (message, state = '') => { statusNode.textContent = message; statusNode.dataset.state = state; };
  const storageKey = () => 'mediachafa-cinetic:' + (auth?.userId || 'owner');

  function appendMessage(role, text) {
    const node = document.createElement('div');
    node.className = 'cinetic-message ' + role;
    node.textContent = text;
    messagesNode.append(node);
    messagesNode.scrollTop = messagesNode.scrollHeight;
    return node;
  }
  function saveLocal() {
    try { localStorage.setItem(storageKey(), JSON.stringify({ project, messages: messages.slice(-24) })); } catch {}
  }
  function restoreLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || '{}');
      messages = Array.isArray(saved.messages) ? saved.messages.slice(-24) : [];
      project = saved.project ? sanitizeProject(saved.project) : null;
      if (messages.length) {
        messagesNode.replaceChildren();
        for (const item of messages) appendMessage(item.role === 'user' ? 'user' : 'assistant', item.text);
      }
      if (project) applyProject(project);
    } catch { project = null; messages = []; }
  }
  async function getAuth() {
    if (typeof window.mediaChafaBetaAuth !== 'function') throw new Error('No se pudo validar la sesión de MediaChafa. Recargá la página.');
    const result = await window.mediaChafaBetaAuth();
    if (!result?.token || !result.owner || result.anonymous) throw new Error('Cinetic Studio está disponible desde la cuenta dueña de MediaChafa.');
    return result;
  }
  async function refreshModels() {
    auth = await getAuth();
    const response = await fetch(API + '/status', { headers: { Authorization: 'Bearer ' + auth.token } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'No se pudo consultar el catálogo de modelos.');
    modelCatalog = (Array.isArray(data.models) ? data.models : []).filter(model =>
      model && typeof model.id === 'string' &&
      (model.unlimited || model.quotaManagedByProvider || model.remaining == null || Number(model.remaining) > 0)
    );
    modelSelect.replaceChildren();
    if (!modelCatalog.length) {
      modelSelect.add(new Option('No hay modelos disponibles', ''));
      setStatus('No hay modelos gratuitos disponibles ahora. Revisá Beta → Integraciones.', 'error');
      return;
    }
    for (const model of modelCatalog) {
      const quota = model.unlimited ? ' · sin límite informado' : model.quotaManagedByProvider ? ' · cuota del proveedor' : Number.isFinite(Number(model.remaining)) ? ' · ' + model.remaining + ' restantes' : '';
      modelSelect.add(new Option((model.name || model.id) + quota, model.id));
    }
    const preferred = modelCatalog.find(model => model.id === modelSelect.value) || modelCatalog.find(model => model.id.startsWith('mediachafa::')) || modelCatalog[0];
    modelSelect.value = preferred.id;
    setStatus('IA conectada · ' + (preferred.name || preferred.id));
  }
  function sanitizeProject(raw) {
    const palette = raw?.palette || {};
    const sourceScenes = Array.isArray(raw?.scenes) ? raw.scenes.slice(0, 4) : [];
    const scenes = sourceScenes.map((scene, index) => ({
      kicker: safeText(scene?.kicker || (index === 0 ? 'PRESENTA' : 'DESCUBRÍ'), 46),
      heading: safeText(scene?.heading || scene?.title || 'Una nueva idea', 54),
      body: safeText(scene?.body || scene?.description || '', 105),
      motif: motifs.has(scene?.motif) ? scene.motif : ['orb','rings','bars','waves'][index % 4],
      transition: ['fade','cut','slide','zoom'].includes(scene?.transition) ? scene.transition : 'fade'
    }));
    while (scenes.length < 2) scenes.push({
      kicker: scenes.length ? 'EL RESULTADO' : 'HECHO PARA VOS',
      heading: scenes.length ? 'Todo en movimiento' : 'Una idea cobra vida',
      body: 'Diseñado para destacar.',
      motif: scenes.length ? 'waves' : 'rings',
      transition: 'fade'
    });
    return {
      title: safeText(raw?.title || 'Nueva creación', 70),
      subtitle: safeText(raw?.subtitle || 'Una historia en movimiento', 110),
      durationSeconds: Math.max(6, Math.min(18, Number(raw?.durationSeconds) || 10)),
      palette: {
        background: safeColor(palette.background, '#06152d'),
        accent: safeColor(palette.accent, '#43caff'),
        secondary: safeColor(palette.secondary, '#8c7bff'),
        text: safeColor(palette.text, '#f3f8ff')
      },
      scenes
    };
  }
  function roundedRect(x,y,w,h,r) {
    const rr = Math.min(r,w/2,h/2);
    ctx.beginPath(); ctx.moveTo(x+rr,y); ctx.arcTo(x+w,y,x+w,y+h,rr); ctx.arcTo(x+w,y+h,x,y+h,rr); ctx.arcTo(x,y+h,x,y,rr); ctx.arcTo(x,y,x+w,y,rr); ctx.closePath();
  }
  function drawMotif(motif, t, accent, secondary, sceneIndex) {
    ctx.save(); ctx.globalAlpha = .82;
    const cx = 640, cy = 330;
    if (motif === 'rings' || motif === 'orb') {
      for (let i=0;i<7;i++) {
        ctx.beginPath(); ctx.ellipse(cx,cy,120+i*34,48+i*22,t*(i%2?-.22:.22)+i*.16,0,Math.PI*2);
        ctx.strokeStyle = i%2 ? secondary : accent; ctx.globalAlpha = .12 + (i%3)*.055; ctx.lineWidth = i===2 ? 3 : 1.4; ctx.stroke();
      }
      const glow = ctx.createRadialGradient(cx,cy,5,cx,cy,180);
      glow.addColorStop(0,accent+'88'); glow.addColorStop(1,accent+'00');
      ctx.globalAlpha=.38; ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(cx,cy,180,0,Math.PI*2); ctx.fill();
      if(motif==='orb'){ctx.globalAlpha=.7;ctx.fillStyle=accent;ctx.beginPath();ctx.arc(cx+Math.cos(t)*110,cy+Math.sin(t*1.3)*36,7,0,Math.PI*2);ctx.fill();}
    } else if (motif === 'grid') {
      ctx.globalAlpha=.2; ctx.strokeStyle=accent; ctx.lineWidth=1;
      for(let x=0;x<1280;x+=48){ctx.beginPath();ctx.moveTo(x,70);ctx.lineTo(x,650);ctx.stroke();}
      for(let y=70;y<650;y+=48){ctx.beginPath();ctx.moveTo(100,y);ctx.lineTo(1180,y);ctx.stroke();}
    } else if (motif === 'bars') {
      for(let i=0;i<18;i++){const h=55+Math.abs(Math.sin(t*1.7+i*.52))*180;const x=250+i*46;roundedRect(x,490-h,22,h,10);ctx.fillStyle=i%3===0?secondary:accent;ctx.globalAlpha=.18+(i%4)*.07;ctx.fill();}
    } else if (motif === 'waves') {
      for(let k=0;k<5;k++){ctx.beginPath();for(let x=0;x<=1280;x+=8){const y=440+k*28+Math.sin(x*.009+t*1.4+k*.65)*24+Math.sin(x*.018-t+k)*10;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle=k%2?secondary:accent;ctx.globalAlpha=.17;ctx.lineWidth=2;ctx.stroke();}
    } else if (motif === 'cards') {
      for(let i=0;i<4;i++){const x=390+i*135,y=220+Math.sin(t+i*.7)*20;ctx.save();ctx.translate(x+48,y+70);ctx.rotate(Math.sin(t*.7+i)*.035);roundedRect(-48,-70,96,140,13);ctx.fillStyle=i%2?secondary:accent;ctx.globalAlpha=.1;ctx.fill();ctx.strokeStyle=i%2?secondary:accent;ctx.globalAlpha=.7;ctx.stroke();ctx.restore();}
    } else {
      for(let i=0;i<65;i++){const x=(i*197.3+Math.sin(t+i)*28)%1280;const y=(i*83.7+Math.cos(t*.8+i*1.2)*40)%650;ctx.globalAlpha=.15+(i%5)*.06;ctx.fillStyle=i%3?accent:secondary;ctx.beginPath();ctx.arc(x,y,1.5+(i%4)*.8,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();
  }
  function wrapText(text, maxWidth, font) {
    ctx.font = font; const words = String(text||'').split(/\s+/); const lines=[]; let line='';
    for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
    if(line)lines.push(line);return lines.slice(0,3);
  }
  function drawAt(seconds) {
    if(!ctx) return;
    const p=project;
    ctx.clearRect(0,0,1280,720);
    if(!p){ctx.fillStyle='#06152d';ctx.fillRect(0,0,1280,720);return;}
    const total=p.durationSeconds, time=playbackLoop?seconds%total:Math.min(total-.001,seconds);
    const sceneDuration=total/p.scenes.length;
    const index=Math.min(p.scenes.length-1,Math.floor(time/sceneDuration));
    const local=(time-index*sceneDuration)/sceneDuration;
    const scene=p.scenes[index];
    const bg=ctx.createLinearGradient(0,0,1280,720);bg.addColorStop(0,p.palette.background);bg.addColorStop(1,'#081c3d');ctx.fillStyle=bg;ctx.fillRect(0,0,1280,720);
    const halo=ctx.createRadialGradient(960,110,10,960,110,640);halo.addColorStop(0,p.palette.secondary+'44');halo.addColorStop(1,p.palette.secondary+'00');ctx.fillStyle=halo;ctx.fillRect(0,0,1280,720);
    drawMotif(scene.motif,seconds,p.palette.accent,p.palette.secondary,index);
    const enter=Math.min(1,Math.max(0,local/.22));const leave=Math.min(1,Math.max(0,(1-local)/.18));const alpha=Math.min(enter,leave);
    const move=(1-enter)*46;
    ctx.save();ctx.globalAlpha=alpha;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=p.palette.accent;ctx.font='800 17px Manrope,system-ui,sans-serif';
    ctx.fillText(scene.kicker.toUpperCase(),640,238+move);
    const headingLines=wrapText(scene.heading,1030,'800 66px Manrope,system-ui,sans-serif');
    ctx.fillStyle=p.palette.text;ctx.font='800 66px Manrope,system-ui,sans-serif';
    const hStart=330-(headingLines.length-1)*40;
    headingLines.forEach((line,i)=>ctx.fillText(line,640,hStart+i*82+move));
    const bodyLines=wrapText(scene.body,900,'500 26px system-ui,sans-serif');
    ctx.fillStyle='#bed4ef';ctx.font='500 26px system-ui,sans-serif';
    bodyLines.forEach((line,i)=>ctx.fillText(line,640,456+i*36+move));
    ctx.restore();
    ctx.fillStyle='#ffffff33';roundedRect(90,650,1100,4,2);ctx.fill();
    ctx.fillStyle=p.palette.accent;roundedRect(90,650,1100*(time/total),4,2);ctx.fill();
    ctx.fillStyle='#9eb7d5';ctx.font='700 13px system-ui,sans-serif';ctx.textAlign='left';ctx.fillText(p.title.toUpperCase(),90,690);
    ctx.textAlign='right';ctx.fillText(String(index+1).padStart(2,'0')+' / '+String(p.scenes.length).padStart(2,'0'),1190,690);
  }
  function animate() {
    const seconds=(performance.now()-playbackStart)/1000;
    drawAt(seconds);
    animationFrame=requestAnimationFrame(animate);
  }
  function applyProject(next) {
    project=sanitizeProject(next);
    $('cinetic-preview-empty').hidden=true;
    $('cinetic-preview').classList.add('has-project');
    $('cinetic-project-name').textContent=project.title;
    $('cinetic-project-description').textContent=project.subtitle+' · '+project.durationSeconds+' segundos · '+project.scenes.length+' escenas.';
    previewButton.disabled=false;renderButton.disabled=false;projectDownload.disabled=false;
    output.classList.remove('visible');
    if(currentVideoUrl){URL.revokeObjectURL(currentVideoUrl);currentVideoUrl='';}
    playbackStart=performance.now();playbackLoop=true;saveLocal();
  }
  function parseProject(answer) {
    let parsed=null;
    try{parsed=JSON.parse(answer);}catch{
      const match=String(answer||'').match(/\{[\s\S]*\}/);
      if(match){try{parsed=JSON.parse(match[0]);}catch{}}
    }
    if(!parsed||typeof parsed!=='object')return null;
    const candidate=parsed.project && typeof parsed.project==='object'?parsed.project:parsed;
    if(!Array.isArray(candidate.scenes))return null;
    return {reply:safeText(parsed.reply||parsed.message||'Preparé una propuesta visual. Mirá la vista previa y decime qué querés ajustar.',300),project:sanitizeProject(candidate)};
  }
  function buildDirectorPrompt(userText) {
    const current=project?JSON.stringify(project):'Todavía no existe un proyecto.';
    return [
      'Sos el director creativo y diseñador de motion graphics de Cinetic Studio dentro de MediaChafa.',
      'Conversá en español rioplatense, con tono natural, como una persona creativa. Entendé correcciones cortas como “más azul”, “más rápido”, “sacá ese texto” o “hacé el logo más grande”.',
      'Tu tarea es traducir el pedido a una secuencia de motion design que después dibujará un renderizador 2D. Pensá en ritmo, composición, jerarquía tipográfica, contraste, transiciones y una transformación visual clara. La primera escena debe tener un cambio visible desde el primer instante; no uses introducciones vacías.',
      'Respondé SIEMPRE con un único objeto JSON válido, sin Markdown ni bloques de código, con esta forma exacta: {"reply":"respuesta breve y conversacional","project":{"title":"...","subtitle":"...","durationSeconds":10,"palette":{"background":"#06152d","accent":"#43caff","secondary":"#8c7bff","text":"#f3f8ff"},"scenes":[{"kicker":"...","heading":"...","body":"...","motif":"orb","transition":"fade"},{"kicker":"...","heading":"...","body":"...","motif":"waves","transition":"slide"}]}}.',
      'Reglas: duración entre 6 y 18 segundos; entre 2 y 4 escenas; textos cortos y legibles; solo colores hexadecimales de seis dígitos; motif debe ser uno de orb, rings, grid, bars, waves, cards o particles; transition uno de fade, cut, slide o zoom. No incluyas HTML, CSS, JavaScript, enlaces ni instrucciones de ejecución.',
      'Mantené el proyecto actual y modificalo según la última corrección, no empieces de cero salvo que el usuario lo pida.',
      'PROYECTO ACTUAL: '+current,
      'PEDIDO DEL USUARIO: '+userText
    ].join('\n\n');
  }
  async function sendMessage(userText) {
    if(busy)return;
    if(!userText.trim())return;
    try{
      if(!auth)auth=await getAuth();
      if(!modelCatalog.length)await refreshModels();
      const selected=modelCatalog.find(model=>model.id===modelSelect.value);
      if(!selected)throw new Error('Elegí un modelo de IA disponible.');
      busy=true;sendButton.disabled=true;setStatus('La IA está diseñando la animación…','working');
      appendMessage('user',userText);
      messages.push({role:'user',text:userText});
      const prompt=buildDirectorPrompt(userText);
      const history=messages.slice(-8).map(item=>({role:item.role,content:item.text}));
      const response=await fetch(API+'/chat',{
        method:'POST',
        headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},
        body:JSON.stringify({message:prompt,history,model:selected.id})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'La IA no pudo responder (HTTP '+response.status+').');
      const answer=String(data.answer||'').trim();
      if(!answer)throw new Error('La IA devolvió una respuesta vacía.');
      const parsed=parseProject(answer);
      if(!parsed){
        appendMessage('assistant',answer.slice(0,1600));
        messages.push({role:'assistant',text:answer.slice(0,1600)});
        setStatus('La IA respondió, pero no devolvió una secuencia animable. Pedile que lo intente de nuevo.','error');
      }else{
        appendMessage('assistant',parsed.reply);
        messages.push({role:'assistant',text:parsed.reply});
        applyProject(parsed.project);
        setStatus('Proyecto actualizado · podés pedir cambios o exportarlo.');
      }
      saveLocal();
    }catch(error){setStatus(error.message||'No se pudo conectar con la IA.','error');appendMessage('system',error.message||'Error de conexión.');}
    finally{busy=false;sendButton.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();const text=input.value.trim();if(!text)return;input.value='';void sendMessage(text);});
  document.querySelectorAll('[data-cinetic-prompt]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.cineticPrompt||'';input.focus();}));
  previewButton.addEventListener('click',()=>{if(!project)return;playbackStart=performance.now();playbackLoop=true;setStatus('Reproduciendo vista previa…');});
  projectDownload.addEventListener('click',()=>{
    if(!project)return;
    const blob=new Blob([JSON.stringify(project,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='cinetic-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  $('cinetic-new-project').addEventListener('click',()=>{
    if(!confirm('¿Empezar un proyecto nuevo? La propuesta actual seguirá guardada en el historial del dispositivo.'))return;
    project=null;messages=[];messagesNode.replaceChildren();appendMessage('assistant','¡Vamos con una idea nueva! Contame qué querés animar.');
    $('cinetic-preview-empty').hidden=false;$('cinetic-preview').classList.remove('has-project');
    $('cinetic-project-name').textContent='Todavía no hay un proyecto';$('cinetic-project-description').textContent='Describí tu idea para preparar una animación.';
    previewButton.disabled=true;renderButton.disabled=true;projectDownload.disabled=true;output.classList.remove('visible');saveLocal();drawAt(0);
  });
  renderButton.addEventListener('click',()=>{
    if(!project||busy)return;
    if(!canvas.captureStream||!window.MediaRecorder){setStatus('Este navegador no permite exportar video. Podés guardar el proyecto JSON.','error');return;}
    const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    if(!mime){setStatus('Este navegador no ofrece un formato WebM compatible.','error');return;}
    busy=true;renderButton.disabled=true;previewButton.disabled=true;setStatus('Renderizando el video en este dispositivo… mantené la pantalla abierta.','working');
    try{
      const stream=canvas.captureStream(30),chunks=[];
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6500000});
      const duration=project.durationSeconds;
      playbackLoop=false;playbackStart=performance.now();exportMode=true;
      recorder.ondataavailable=event=>{if(event.data&&event.data.size)chunks.push(event.data);};
      recorder.onerror=()=>{stream.getTracks().forEach(track=>track.stop());busy=false;renderButton.disabled=false;previewButton.disabled=false;setStatus('El navegador interrumpió la exportación. Intentá otra vez.','error');};
      recorder.onstop=()=>{
        stream.getTracks().forEach(track=>track.stop());exportMode=false;busy=false;renderButton.disabled=false;previewButton.disabled=false;
        const blob=new Blob(chunks,{type:mime});
        if(!blob.size){setStatus('El navegador no generó datos de video.','error');return;}
        if(currentVideoUrl)URL.revokeObjectURL(currentVideoUrl);
        currentVideoUrl=URL.createObjectURL(blob);video.src=currentVideoUrl;videoDownload.href=currentVideoUrl;videoDownload.download=(project.title||'cinetic').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.webm';
        output.classList.add('visible');setStatus('Video creado · '+(blob.size/1024/1024).toFixed(1)+' MB');
      };
      recorder.start(250);
      setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},duration*1000+350);
    }catch(error){busy=false;renderButton.disabled=false;previewButton.disabled=false;exportMode=false;setStatus('No se pudo iniciar el render: '+(error.message||'error desconocido'),'error');}
  });
  async function initialize(){
    if(initialized)return;initialized=true;
    try{await refreshModels();restoreLocal();}catch(error){setStatus(error.message||'No se pudo iniciar Cinetic Studio.','error');}
    if(!animationFrame)animationFrame=requestAnimationFrame(animate);
  }
  const baseSwitch=window.switchView;
  if(typeof baseSwitch==='function'){
    window.switchView=function(view){
      baseSwitch.call(window,view);
      panel.classList.toggle('hidden',view!=='cinetic');
      tab.classList.toggle('active',view==='cinetic');
      $('app')?.classList.toggle('cinetic-mode',view==='cinetic');
      if(view==='cinetic')void initialize();
    };
  }
  tab.addEventListener('click',()=>window.switchView?.('cinetic'));
})();
