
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
    const safeAspect = ['16:9','9:16','1:1','4:5'].includes(raw?.settings?.aspectRatio) ? raw.settings.aspectRatio : '16:9';
    const safeFps = [30,60].includes(Number(raw?.settings?.fps)) ? Number(raw.settings.fps) : 60;
    const sourceScenes = Array.isArray(raw?.scenes) ? raw.scenes.slice(0, 6) : [];
    const sceneCount = Math.max(1, sourceScenes.length || 3);
    const totalDuration = Math.max(8, Math.min(26, Number(raw?.durationSeconds) || 18));
    const scenes = sourceScenes.map((scene, index) => {
      const layers = (Array.isArray(scene?.layers) ? scene.layers : []).slice(0,10).map(layer => ({
        kind: ['text','shape','card','metric','line','image'].includes(layer?.kind) ? layer.kind : 'text',
        text: safeText(layer?.text || layer?.label || '',100),
        shape: safeText(layer?.shape || 'orb',24),
        x: Math.max(.05,Math.min(.95,Number(layer?.x) || .5)),
        y: Math.max(.05,Math.min(.95,Number(layer?.y) || .5)),
        size: Math.max(.1,Math.min(2.2,Number(layer?.size) || 1)),
        color: safeColor(layer?.color,'#43caff'),
        enter: ['rise','fade','pop','focus','wipe','type','tracking','scale'].includes(layer?.enter) ? layer.enter : 'rise',
        start: Math.max(0,Math.min(8,Number(layer?.start) || .2))
      }));
      return {
        kicker: safeText(scene?.kicker || (index === 0 ? 'PRESENTA' : 'DESCUBRÍ'),48),
        heading: safeText(scene?.heading || scene?.title || 'Una nueva idea',76),
        body: safeText(scene?.body || scene?.description || '',130),
        motif: ['orb','rings','grid','bars','waves','cards','particles','orbit','planet','portal','data','phone','globe'].includes(scene?.motif) ? scene.motif : ['orb','rings','particles','waves','cards','data'][index],
        transition: ['fade','cut','resolution_cut','bands','seam','ink_transfer'].includes(scene?.transition) ? scene.transition : (index ? 'resolution_cut' : 'fade'),
        layout: ['center','product','demo','showcase'].includes(scene?.layout) ? scene.layout : 'center',
        layers
      };
    });
    while (scenes.length < 3) scenes.push({
      kicker: scenes.length ? 'EL RESULTADO' : 'HECHO PARA VOS',
      heading: scenes.length ? 'Todo en movimiento' : 'Una idea cobra vida',
      body: 'Diseñado para destacar.',
      motif: scenes.length ? 'waves' : 'particles',
      transition: scenes.length ? 'resolution_cut' : 'fade',
      layout: 'center',
      layers: []
    });
    const rawAudio = raw?.audio && typeof raw.audio === 'object' ? raw.audio : {};
    return {
      title: safeText(raw?.title || 'Nueva creación',72),
      subtitle: safeText(raw?.subtitle || 'Una historia en movimiento',180),
      durationSeconds: totalDuration,
      settings: { aspectRatio: safeAspect, fps: safeFps },
      palette: {
        background: safeColor(palette.background,'#06152d'),
        accent: safeColor(palette.accent,'#43caff'),
        secondary: safeColor(palette.secondary,'#8c7bff'),
        text: safeColor(palette.text,'#f3f8ff'),
        muted: safeColor(palette.muted,'#b8cbe4')
      },
      audio: { mood: ['cinematic','energetic','calm','dark'].includes(rawAudio.mood) ? rawAudio.mood : 'cinematic' },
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
    $('cinetic-project-description').textContent=project.subtitle+' · '+project.durationSeconds+' segundos · '+project.scenes.length+' escenas · '+project.settings.aspectRatio+' · '+project.settings.fps+' fps.';
    if($('cinetic-aspect'))$('cinetic-aspect').value=project.settings.aspectRatio;
    if($('cinetic-fps'))$('cinetic-fps').value=String(project.settings.fps);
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
      'Sos el director creativo y artista de motion design de Cinetic Studio en MediaChafa. No sos un generador de diapositivas.',
      'Conversá en español rioplatense, natural y creativo. Entendé correcciones cortas y conservá el proyecto actual. El objetivo es una pieza cinematográfica original, con ritmo, jerarquía, transformación visual, profundidad y un final deliberado.',
      'Diseñá primero la historia: promesa visible en los primeros dos segundos, tres consecuencias visuales conectadas, un cambio de composición importante cerca de la mitad y un cierre que se lea y respire. No llenes el metraje con halos o movimiento de fondo sin sentido. Cada corte debe mostrar una consecuencia.',
      'Usá las herramientas del motor Cinetic: composición por capas, tipografía legible, reveals, material y luz, transición por resolución, bandas, seam y transferencia de tinta, ritmo temporal, movimiento con exposición y mezcla estéreo. Las capas deben apoyar la acción, no convertirse en adornos.',
      'Respondé SIEMPRE con un único JSON válido y sin Markdown: {"reply":"explicación breve y conversacional","project":{"title":"...","subtitle":"...","durationSeconds":18,"settings":{"aspectRatio":"16:9","fps":60},"palette":{"background":"#06152d","accent":"#43caff","secondary":"#8c7bff","text":"#f3f8ff","muted":"#b8cbe4"},"audio":{"mood":"cinematic"},"scenes":[{"kicker":"...","heading":"...","body":"...","motif":"particles","transition":"fade","layout":"center","layers":[{"kind":"shape","shape":"rings","x":0.5,"y":0.5,"size":1,"color":"#43caff","enter":"focus","start":0.1},{"kind":"text","text":"...","x":0.5,"y":0.78,"size":1,"color":"#f3f8ff","enter":"tracking","start":0.25}]},{"kicker":"...","heading":"...","body":"...","motif":"data","transition":"bands","layout":"product","layers":[]},{"kicker":"...","heading":"...","body":"...","motif":"orb","transition":"ink_transfer","layout":"center","layers":[]}]}}.',
      'Reglas técnicas: durationSeconds 16–22 por defecto (8–26 permitido); 3–6 escenas; settings.aspectRatio solo 16:9, 9:16, 1:1 o 4:5; fps 60 por defecto o 30. palette usa hex #RRGGBB. audio.mood solo cinematic, energetic, calm o dark. motif solo orb, rings, grid, bars, waves, cards, particles, orbit, planet, portal, data, phone o globe. transition solo cut, fade, resolution_cut, bands, seam o ink_transfer. layout solo center, product, demo o showcase. layers admite máximo 10 por escena y kind text, shape, card, metric o line; cada capa debe usar coordenadas relativas x/y de 0.05 a 0.95, size entre 0.1 y 2.2, enter rise/fade/pop/focus/wipe/type/tracking/scale y start en segundos. Usá pocas capas con intención. No incluyas código, scripts, HTML ni comandos.',
      'Componé para la proporción seleccionada; no recortes una pieza horizontal para volverla vertical. Preservá márgenes, contraste y lectura móvil. Si el usuario pide una corrección, no cambies elementos que no mencionó.',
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
  renderButton.addEventListener('click',async()=>{
    if(!project||busy)return;
    if(!auth) {
      try { auth=await getAuth(); }
      catch(error) { setStatus(error.message||'No se pudo comprobar la sesión.','error');return; }
    }
    const aspect=$('cinetic-aspect')?.value || project.settings.aspectRatio || '16:9';
    const fps=Number($('cinetic-fps')?.value || project.settings.fps || 60);
    project.settings={aspectRatio:aspect,fps:[30,60].includes(fps)?fps:60};
    busy=true;renderButton.disabled=true;previewButton.disabled=true;sendButton.disabled=true;
    output.classList.remove('visible');
    setStatus('Enviando el proyecto al motor Cinetic remoto…','working');
    try {
      const startResponse=await fetch(API+'/cinetic/render',{
        method:'POST',
        headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},
        body:JSON.stringify({project})
      });
      const started=await startResponse.json().catch(()=>({}));
      if(!startResponse.ok||!started.jobId)throw new Error(started.error||'No se pudo iniciar el render Cinetic (HTTP '+startResponse.status+').');
      const jobId=String(started.jobId);
      let job=null;
      const deadline=Date.now()+29*60*1000;
      let attempt=0;
      while(Date.now()<deadline){
        attempt++;
        const response=await fetch(API+'/cinetic/jobs/'+encodeURIComponent(jobId),{
          headers:{Authorization:'Bearer '+auth.token}
        });
        job=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(job.error||'Falló la consulta del render (HTTP '+response.status+').');
        if(['completed','failed','error'].includes(String(job.status).toLowerCase()))break;
        setStatus(job.message||('Cinetic renderizando · comprobación '+attempt+'…'),'working');
        await new Promise(resolve=>setTimeout(resolve,3500));
      }
      if(!job||!['completed'].includes(String(job.status).toLowerCase())){
        if(job&&['failed','error'].includes(String(job.status).toLowerCase()))throw new Error(job.error||'Cinetic no pudo terminar el render.');
        throw new Error('El render continúa en segundo plano. Volvé a consultar el trabajo desde Cinetic.');
      }
      if(!job.videoUrl)throw new Error('El motor terminó, pero no devolvió el enlace privado del MP4.');
      video.src=job.videoUrl;
      video.load();
      videoDownload.href=job.videoUrl+(job.videoUrl.includes('?')?'&':'?')+'download=1';
      videoDownload.textContent='Descargar MP4 H.264';
      videoDownload.download=(project.title||'cinetic').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.mp4';
      output.classList.add('visible');
      const poster=$('cinetic-poster'); if(poster)poster.remove();
      const storyboard=$('cinetic-storyboard'); if(storyboard)storyboard.remove();
      if(job.posterData){
        const img=document.createElement('img');img.id='cinetic-poster';img.src='data:image/png;base64,'+job.posterData;
        img.alt='Fotograma final del render Cinetic';img.loading='lazy';
        img.style.cssText='display:block;width:min(100%,520px);max-height:360px;object-fit:contain;border:1px solid #28496e;border-radius:10px;margin:14px 0';
        output.append(img);
      }
      if(job.storyboardData){
        const img=document.createElement('img');img.id='cinetic-storyboard';img.src='data:image/png;base64,'+job.storyboardData;
        img.alt='Plancha de revisión del video';img.loading='lazy';
        img.style.cssText='display:block;width:100%;max-height:460px;object-fit:contain;border:1px solid #28496e;border-radius:10px;margin:14px 0';
        output.append(img);
      }
      const review=job.review||{};
      const detail=$('cinetic-review'); if(detail)detail.remove();
      const note=document.createElement('div');note.id='cinetic-review';note.className='cinetic-review-card';
      const format=(review.width&&review.height?review.width+'×'+review.height:'MP4')+' · '+(review.fps||project.settings.fps)+' fps'+(review.videoCodec?' · '+review.videoCodec:'')+(review.audioCodec?' · '+review.audioCodec:'');
      const pace=review.paceReview||{};
      note.textContent='Render verificado: '+format+'. '+(pace.inspect?.length?'La revisión marcó '+pace.inspect.length+' pasaje(s) para mirar. ':'')+'El análisis de movimiento es una ayuda de montaje, no una puntuación automática.';
      output.append(note);
      if(job.runUrl){
        const run=document.createElement('a');run.href=job.runUrl;run.target='_blank';run.rel='noopener noreferrer';
        run.className='beta-link';run.textContent='Ver ejecución del motor Cinetic en GitHub Actions ↗';output.append(run);
      }
      setStatus('MP4 terminado · '+format+'. Podés reproducirlo o descargarlo.');
      saveLocal();
    }catch(error){
      setStatus(error.message||'No se pudo completar el render Cinetic.','error');
      appendMessage('system',error.message||'Error del motor de render.');
    }finally{
      busy=false;renderButton.disabled=!project;previewButton.disabled=!project;sendButton.disabled=false;
    }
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
