'use strict';
(() => {
  const stage = document.querySelector('#stage'), controls = document.querySelector('#controls'),
    modal = document.querySelector('#modal'), notice = document.querySelector('#notice'),
    status = document.querySelector('#status');
  let state, busy = false, reading = false, serial = 0, timer, revealed = null, panel = '';
  const safe = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button = (label, action, cls='', extra='') => `<button class="${cls}" data-act="${action}" ${extra}>${label}</button>`;
  const byName = name => state.players.findIndex(p=>p.name===name);
  const number = n => Number(n).toLocaleString('ru-RU').replace('-','−');
  const host = () => state.role === 'host';
  const colors = ['#fa98bd','#69d9ff','#fdc569','#a998ff','#82eac2','#ff967b'];

  function cat(i=0, big=false) {
    const eyes = [
      '<path d="M22 37q4-8 9 0m13 0q4-8 9 0" fill="none"/>',
      '<path d="M26 33v5m22-5v5" stroke-width="5"/>',
      '<path d="M21 34q5 7 10 0m12 0q5 7 10 0" fill="none"/>',
      '<path d="M26 33v5m19-4 8 3-8 2" fill="none"/>',
      '<path d="M21 33l9 4-9 2m25-6 8 4-8 2" fill="none"/>',
      '<path d="M26 33v5m22-5v5" stroke-width="5"/>'
    ];
    return `<svg aria-hidden="true" class="cat" viewBox="0 0 74 64" fill="none" stroke="#211447" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 34 8 8Q8 3 12 5L27 15Q37 12 47 15L62 5Q66 3 66 8L65 34Q70 58 37 59Q4 58 9 34Z" fill="${big?'#ffae43':colors[i%6]}"/>
      <path d="M14 24 13 12 23 19M60 24 61 12 51 19" fill="#ff6d86" stroke="none"/>
      <path d="M15 49Q30 34 37 42Q45 34 59 49Q55 57 37 57Q19 57 15 49" stroke="none" fill="#fff1cd"/>
      <path d="M30 17l2 5m5-6v8m7-7-2 5" opacity=".22" stroke-width="3.5"/>
      ${eyes[i%6]}
      <path fill="#211447" d="M34 40h6l-3 3Z" stroke-width="2"/>
      <path d="M29 45q4 5 8-2 4 7 8 2" stroke-width="2"/>
      <path d="M16 40 3 37m13 8L3 47m55-7 13-3m-13 8 13 2" stroke-width="2.25"/>
      ${i===5?'<path fill="#fff0a0" d="M53 17 47 10q-2-2-3 1l-1 8q0 3 3 2l7-2 6 6q2 1 3-1l1-8q0-2-3-2Z" stroke-width="2"/>':''}
    </svg>`;
  }

  function lobby() {
    return `<section class="lobby">
      <div class="poster">
        <div class="mascot">
          <svg class="rays" viewBox="0 0 360 200" fill="#ffda57" aria-hidden="true">
            <path d="M62 88q5 27 23 31-18 4-23 31-4-27-23-31 19-4 23-31M275 14q4 23 23 27-19 4-23 27-4-23-23-27 19-4 23-27"/>
            <g stroke-width="9" stroke-linecap="round" stroke="#ff8bab"><path d="M82 34 72 16m-9 41L41 49m253 67 21-14m-18 36 14 2"/></g>
            <circle cx="27" cy="82" r="5" fill="#8affce"/><circle cx="316" cy="63" r="7" fill="#95ddff"/>
          </svg>
          ${cat(3,true)}
        </div>
        <h1>Семейный<br><em>переполох</em></h1>
        <p>8 категорий <b>✦</b> 40 вопросов</p>
      </div>
      <div class="join">
        <h2>Кто играет?</h2>
        <p>Выбери своё имя, чтобы войти в игру.</p>
        <div class="names">${state.players.map((p,i)=>button(`${cat(i)}<span>${safe(p.name)}${p.claimed?'<small>Уже в игре</small>':''}</span>`,'join','person',`data-i="${i}" ${p.claimed?'disabled':''}`)).join('')}</div>
        <p class="hint">${state.players.some(p=>p.claimed)?'Имя занято? Попроси ведущего освободить его.':'Вопрос читает ведущий. Отвечаем вслух!'}</p>
      </div>
    </section>`;
  }

  function scores(final=false){
    const sorted = [...state.players].sort((a,b)=>b.score-a.score);
    return `<section class="scores ${final?'final':''}">
      <h2>${final?'Итоги игры':'Счёт'}</h2>
      <div class="list">${sorted.map((p,i)=>`<div class="score ${p.name===state.me?'is-me':''}">
        ${cat(byName(p.name))}<div class="nick">${safe(p.name)}${state.me===p.name?'<small>Вы</small>':''}${p.online?'<i aria-label="В сети"></i>':''}</div>
        <strong>${number(p.score)}</strong>
      </div>`).join('')}</div>
    </section>`;
  }

  function board() {
    return `<section class="board">
      <div class="row"><h2>Игровое поле</h2><strong>${state.used.length} / 40</strong></div>
      <p>${host()?'Выбери стоимость вопроса, чтобы открыть его для всех.':'Назови ведущему тему и стоимость вопроса.'}</p>
      <div class="grid">${state.categories.map((c,r)=>`<div class="topic">${safe(c.title)}</div>${c.values.map((n,k)=>{
        const id=r*5+k, done=state.used.includes(id);
        const label = `${safe(c.title)}, ${n}${done?', сыграно':''}`;
        return host()&&!done?button(n,'open','cell',`data-i="${id}" aria-label="${label}"`):`<div class="cell ${done?'done':''}" aria-label="${label}">${done?'✓':n}</div>`;
      }).join('')}`).join('')}</div>
    </section>`;
  }

  function question() {
    const {id,q,a,buzz,tried} = state.active;
    const c=state.categories[Math.floor(id/5)], value=c.values[id%5], first=buzz[0];
    const myPos=buzz.indexOf(state.me), wrong=tried.includes(state.me);
    return `<section class="question">
      <div class="row"><span class="topic-name">${safe(c.title)}</span><strong>${value} баллов</strong></div>
      <h2>${safe(q)}</h2>
      ${host()? `<div class="answer">${revealed===id?`<p>${safe(a)}</p>`:''}${button(revealed===id?'Скрыть ответ':'Показать ответ','reveal','quiet')}</div>`:
        button(wrong?'Попытка использована':myPos===0?'Отвечай вслух!':myPos>0?`Ты в очереди · ${myPos+1}`:'Знаю!','buzz','buzz '+(myPos===0?'turn':''),wrong||myPos>=0?'disabled':'')}
      <div class="queue" aria-live="polite">
        ${first?`<div class="next">${cat(byName(first))}<div><small>Отвечает</small><strong>${safe(first)}</strong></div></div>`:'<p>Кто знает ответ? Ждём первого нажатия.</p>'}
        ${buzz.length>1?`<p>Дальше · ${buzz.slice(1).map(safe).join(' → ')}</p>`:''}
      </div>
      ${host()?`${first?`<div class="actions">${button('Верно +'+value,'yes','yes')}${button('Неверно −'+value,'no','no')}</div>`:''}
        ${button('Закрыть вопрос без награды','skip','quiet')}`:''}
      ${tried.length?`<p>Уже отвечали · ${tried.map(safe).join(', ')}</p>`:''}
    </section>`;
  }

  function view(){
    if(state.role==='guest') return lobby();
    if(state.finished) {
      const winners=state.players.filter(p=>p.score===Math.max(...state.players.map(t=>t.score)));
      return `<section class="result"><div><div class="winner">${cat(byName(winners[0].name))}</div>
        <p>${winners.length>1?'Ничья!':'Победа!'}</p><h1>${winners.map(w=>safe(w.name)).join(', ')}</h1>
        ${host()?button('Новая игра','reset','primary'):''}</div>${scores(true)}</section>`;
    }
    return `<div class="round">${state.active?question():board()}${scores()}</div>`;
  }

  function update(data){
    const prev=state;
    if(prev && data.role===prev.role && data.me===prev.me && data.version===prev.version &&
      !data.players.some((p,i)=>p.online!==prev.players[i].online||p.claimed!==prev.players[i].claimed)) return;
    state=data;
    const change=!prev || prev.role!==data.role || prev.me!==data.me;
    const page=change || prev.active?.id!==data.active?.id || prev.finished!==data.finished;
    if(page){
      revealed=null;
      if(modal.open) modal.close();
      controls.innerHTML = data.role==='guest'?button('Ведущий','login','quiet'):
        `<b>${host()?'Ведущий':safe(state.me)}</b>${button(host()?'Управление':'Выйти',host()?'manage':'leave','quiet')}`;
      window.scrollTo(0,0);
    }
    if(!page && prev.active && state.active && prev.active.id===state.active.id && prev.version===state.version){
      const section=stage.querySelector('.scores');
      if(section) section.outerHTML=scores(state.finished);
    } else stage.innerHTML=view();
  }

  function showPanel(type){
    panel=type;
    const login=type==='login';
    modal.innerHTML=`<div class="row"><h2 id="modal-heading">${login?'Вход ведущего':'Управление'}</h2>${button('✕','close','quiet','aria-label="Закрыть"')}</div>
      ${login?`<form id="login"><label>Ключ ведущего<input name="key" type="password" required autofocus autocomplete="off" autocapitalize="none" spellcheck="false"></label><button class="primary" type="submit">Войти</button></form>`:
      `<p>Измени счёт или освободи занятое имя. Баллы сохранятся.</p>
        ${state.players.map((p,i)=>`<div class="editor"><b>${safe(p.name)}</b><strong>${number(p.score)}</strong>
          ${button('−100','minus','quiet',`data-i="${i}"`)}${button('+100','plus','quiet',`data-i="${i}"`)}
          ${button('Освободить','kick','quiet',`data-i="${i}" ${p.claimed?'':'disabled'}`)}</div>`).join('')}
        <div class="menu">${state.finished?'':button('Закончить игру','finish','quiet')}${button('Новая игра','reset','quiet')}${button('Выйти','leave','quiet')}</div>`}`;
    if(!modal.open) modal.showModal();
  }

  function inform(msg){
    clearTimeout(timer);
    (modal.open?modal:document.body).append(notice);
    notice.textContent=msg; notice.hidden=false;
    timer=setTimeout(()=>notice.hidden=true,4500);
  }
  modal.addEventListener('close',()=>{panel=''; document.body.append(notice);notice.hidden=true});
  function connection(ok){
    status.textContent=ok?'В эфире':'Нет связи';
    status.className=ok?'on':'off';
  }
  async function request(action='state', payload={}){
    const post=action!=='state';
    if(busy||(!post&&reading)) return;
    if(post) busy=true; else reading=true;
    const seq=++serial;
    const abort=new AbortController(), limit=setTimeout(()=>abort.abort(),9000);
    try {
      const res=await quizFetch('/api/'+action,{cache:'no-store',credentials:'same-origin',signal:abort.signal,
        ...(post?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
      const data=await res.json();
      if(serial!==seq) return;
      connection(true);
      if(!res.ok){
        inform(data.error || 'Не получилось, попробуй снова.');
        return;
      }
      update(data);
      if(post && panel==='manage' && modal.open && host()) showPanel('manage');
    }catch{
      if(serial!==seq) return;
      connection(false);
      if(!state) stage.innerHTML='<div class="loading">Восстанавливаем связь с игрой…<br>Проверь интернет. Ведущему нужно оставить ПК включённым.<br><br><a class="backup" href="./offline.html">Запасная игра для ведущего</a></div>';
      if(post) inform('Нет связи с игрой. Проверь интернет и попробуй снова.');
    }finally{
      clearTimeout(limit);
      if(post) busy=false; else reading=false;
    }
  }

  document.addEventListener('submit',e=>{
    if(e.target.id!=='login')return;
    e.preventDefault();
    const input=e.target.elements.key;
    request('host',{key:input.value.trim()}); input.value='';
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');
    if(!b||busy||b.disabled||!state)return;
    const action=b.dataset.act,i=Number(b.dataset.i), name=state.players[i]?.name, a=state.active;
    switch(action){
      case 'close': return modal.close();
      case 'login': return showPanel('login');
      case 'manage': return showPanel('manage');
      case 'join': return request('join',{name});
      case 'leave': if(confirm(host()?'Выйти? Для нового входа понадобится ключ.':'Освободить имя и выйти?'))request('leave');break;
      case 'open': return request('open',{id:i});
      case 'buzz': return request('buzz',{id:a.id});
      case 'reveal': revealed=revealed===a.id?null:a.id;stage.querySelector('.question').outerHTML=question();break;
      case 'yes':
      case 'no': return request('judge',{id:a.id,name:a.buzz[0],correct:action==='yes'});
      case 'skip': if(confirm('Закрыть этот вопрос без награды?'))request('skip',{id:a.id});break;
      case 'plus':
      case 'minus': return request('score',{name,delta:action==='plus'?100:-100});
      case 'kick': if(confirm('Освободить имя «'+name+'»?'))request('kick',{name});break;
      case 'finish': if(confirm('Завершить игру и показать итоги всем?'))request('finish');break;
      case 'reset': if(confirm('Начать заново и обнулить все баллы?')&&confirm('Текущие результаты будут потеряны. Продолжить?'))request('reset');break;
    }
  });
  function start(){
    const key=new URLSearchParams(location.hash.slice(1)).get('host');
    if(key!==null) {
      history.replaceState(null,'',location.pathname);
      request('host',{key}).then(()=>{if(!state)request()});
    } else request();
  }
  start();
  addEventListener('hashchange',start);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && revealed!==null){
      revealed=null;
      if(state?.active && host())stage.querySelector('.question').outerHTML=question();
    }
    if(!document.hidden)request();
  });
  addEventListener('quiz-update',()=>request());
  setInterval(()=>{if(!document.hidden)request()},2800);
})();
