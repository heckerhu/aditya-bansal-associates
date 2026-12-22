/* Aditya Bansal & Associates. Browser-only interactions. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const byId = id => document.getElementById(id);
  const visible = (node, show) => { node.hidden = !show; };
  const pad = n => String(n).padStart(2, '0');

  // Disclosure navigation. Native link and button tab order is preserved.
  const menu = $('.toggle');
  const keys = $$('.nav-key');
  const expanded = el => el.getAttribute('aria-expanded') === 'true';
  function closeMenus() {
    [menu, ...keys].forEach(k => k.setAttribute('aria-expanded', 'false'));
  }
  menu.addEventListener('click', () => {
    const open = !expanded(menu);
    closeMenus();
    menu.setAttribute('aria-expanded', open);
  });
  keys.forEach(key => {
    key.addEventListener('click', () => {
      const open = !expanded(key);
      keys.forEach(k => k.setAttribute('aria-expanded', k === key && open));
    });
    key.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      if (!expanded(key)) key.click();
      byId(key.getAttribute('aria-controls')).querySelector('a').focus();
    });
  });
  function dismiss(e) {
    if (!e.target.closest('.header')) closeMenus();
    else keys.forEach(key => {
      if (!key.parentNode.contains(e.target)) key.setAttribute('aria-expanded','false');
    });
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const key = keys.find(expanded);
    if (key) {
      key.setAttribute('aria-expanded', 'false');
      key.focus();
    } else if (expanded(menu)) {
      closeMenus();
      menu.focus();
    }
  });
  window.addEventListener('pageshow', closeMenus);
  const wide = matchMedia('(min-width:66rem)');
  if (wide.addEventListener) wide.addEventListener('change', closeMenus);
  document.body.classList.add('enhanced');

  // Never submit personal details to this site. Show a draft first.
  function enquiry() {
    const form = $('#enquiry');
    const fields = form.elements;
    const service = new URLSearchParams(location.search).get('service');
    if (Array.from(fields.service.options).some(o => o.value === service)) {
      fields.service.value = service;
    }
    visible(form, true);
    for (const field of [fields.phone, fields.message]) {
      field.addEventListener('input', () => field.setCustomValidity(''));
    }
    form.addEventListener('submit', e => {
      e.preventDefault();
      const number = fields.phone.value.trim();
      const count = number.replace(/\D/g, '').length;
      if (!/^\+?[\d ()-]+$/.test(number) || count < 10 || count > 15) {
        fields.phone.setCustomValidity('Enter a phone number with 10 to 15 digits.');
      }
      if (!fields.message.value.trim()) fields.message.setCustomValidity('Please describe your enquiry.');
      if (!form.reportValidity()) return;
      const topic = fields.service.selectedOptions[0].text;
      const message = [
        'Hello Aditya Bansal & Associates,', '',
        'Name: ' + fields.person.value.trim(),
        'Phone: ' + number,
        ...(fields.business.value.trim() ? ['Business: ' + fields.business.value.trim()] : []),
        'Subject: ' + topic, '', fields.message.value.trim()
      ].join('\n');
      $('#draft').textContent = message;
      $('#draft-email').href = 'mailto:ca.adibansal@gmail.com?subject=' +
        encodeURIComponent('Website enquiry | ' + topic) + '&body=' + encodeURIComponent(message);
      $('#draft-whatsapp').href = 'https://wa.me/918920440500?text=' + encodeURIComponent(message);
      $('#copy-status').textContent = '';
      visible(form, false);
      visible($('#review'), true);
      $('#review h3').focus();
    });
    $('#edit').addEventListener('click', () => {
      visible(form, true);
      visible($('#review'), false);
      fields.person.focus();
    });
    $('#copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('#draft').textContent);
        $('#copy-status').textContent = 'Message copied.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents($('#draft'));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        $('#copy-status').textContent = 'Select Copy on your device to copy the highlighted message.';
      }
    });
  }
  if ($('#enquiry')) enquiry();

  if (!$('#period') && !$('#calendar')) return;
  $$('.print').forEach(b => b.addEventListener('click', () => window.print()));
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const india = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Asia/Kolkata', day:'numeric', month:'numeric', year:'numeric'
  }).formatToParts(new Date());
  const part = type => Number(india.find(t => t.type === type).value);
  const current = part('year') * 12 + part('month') - 1;
  const today = part('day');
  const monthName = n => months[n % 12] + ' ' + Math.floor(n / 12);

  function pager(initial, earliest, latest, onChange) {
    let position = initial;
    function go(n) {
      position = Math.max(earliest, Math.min(n, latest));
      $('#prev').disabled = position === earliest;
      $('#next').disabled = position === latest;
      $('#month-label').textContent = monthName(position);
      onChange(position);
    }
    $('#prev').addEventListener('click', () => go(position - 1));
    $('#next').addEventListener('click', () => go(position + 1));
    go(position);
    return go;
  }

  function checklist() {
    const ticks = $$('#checks input');
    const memory = new Map();
    let key, local = true;
    visible($('#period'), true);
    function read() {
      if (memory.has(key)) return memory.get(key);
      try {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        return data && typeof data === 'object' ? data : {};
      } catch {
        local = false;
        return {};
      }
    }
    function update() {
      const state = {};
      let done = 0, skipped = 0;
      ticks.forEach(box => {
        const button = box.closest('.check').querySelector('button');
        button.setAttribute('aria-pressed', box.disabled);
        button.textContent = box.disabled ? 'Include' : 'Skip';
        button.setAttribute('aria-label', button.textContent + ' ' + box.nextElementSibling.textContent);
        if (box.disabled) {
          state[box.name] = 'skip';
          skipped++;
        } else if (box.checked) {
          state[box.name] = 'ready';
          done++;
        }
      });
      const total = ticks.length - skipped;
      const count = total ? done + ' of ' + total + ' ready' : 'All items skipped';
      $('#check-count').textContent = count + (skipped && total ? ' · ' + skipped + ' skipped' : '');
      $('#progress').max = total || 1;
      $('#progress').value = done;
      visible($('#progress'), total > 0);
      memory.set(key, state);
      try {
        if (done || skipped) localStorage.setItem(key, JSON.stringify(state));
        else localStorage.removeItem(key);
      } catch { local = false; }
      $('#storage').textContent = local
        ? 'Progress is saved for this month in this browser only.'
        : 'Storage unavailable. Progress lasts only while this page stays open.';
      $('#reset').disabled = !(done || skipped);
    }
    ticks.forEach(box => {
      box.addEventListener('change', update);
      box.closest('.check').querySelector('button').addEventListener('click', () => {
        box.disabled = !box.disabled;
        box.checked = false;
        update();
      });
    });
    $('#reset').addEventListener('click', () => {
      visible($('#confirm'), true);
      $('#cancel').focus();
    });
    $('#cancel').addEventListener('click', () => {
      visible($('#confirm'), false);
      $('#reset').focus();
    });
    $('#clear').addEventListener('click', () => {
      ticks.forEach(b => { b.checked = b.disabled = false; });
      update();
      visible($('#confirm'), false);
      ticks[0].focus();
    });
    // In most cases owners are gathering documents for the month just closed.
    pager(current - 1, current - 60, current + 24, position => {
      key = 'aba.checklist.v1.' + monthName(position);
      const state = read();
      ticks.forEach(box => {
        box.disabled = state[box.name] === 'skip';
        box.checked = state[box.name] === 'ready';
      });
      visible($('#confirm'), false);
      update();
    });
  }
  if ($('#checks')) checklist();

  // Standard dates for common cases. Review notifications before updating rules.
  // Month arguments are zero-based. Sources are linked on calendar.html.
  function obligations(position, frequency, filter) {
    const m = position % 12, y = Math.floor(position / 12);
    const last = monthName(position - 1);
    const quarter = months[(m + 9) % 12] + ' to ' + last;
    const year = (y - 1) + '–' + String(y).slice(-2);
    const events = [];
    const add = (day, kind, title, note) => {
      if (filter === 'all' || kind === filter) events.push({day, title, note});
    };
    add(m === 3 ? 30 : 7, 'tds', 'TDS deposit', 'Regular deductions for ' + last + ' by non-government deductors.');
    const periods = {0:'October to December', 4:'January to March', 6:'April to June', 9:'July to September'};
    if (periods[m]) add(31, 'tds', 'Quarterly TDS statement', 'Report deductions for ' + periods[m] + ' ' + (m === 0 ? y - 1 : y) + '.');
    if (m === 5) add(15, 'tds', 'Salary TDS certificates', 'Issue the applicable certificates to employees for ' + year + '.');

    if (frequency === 'monthly') {
      add(11, 'gst', 'GSTR-1', 'Report outward supplies for ' + last + ' under monthly filing.');
      add(20, 'gst', 'GSTR-3B', 'Summary return and tax payment for ' + last + ' under monthly filing.');
    } else if (m % 3 === 0) {
      add(13, 'gst', 'Quarterly GSTR-1', 'Report outward supplies for ' + quarter + '.');
      add(24, 'gst', 'Quarterly GSTR-3B', 'Delhi QRMP return and balance of tax for ' + quarter + '.');
    } else {
      add(25, 'gst', 'GST payment · PMT-06', 'For Delhi QRMP filers, deposit tax for ' + last + ' if payable.');
    }
    if (m === 11) add(31, 'gst', 'Annual GST return', 'GSTR-9 for ' + year + ', with GSTR-9C where applicable. Check exemptions first.');

    const target = {5:15,8:45,11:75,2:100}[m];
    if (target) add(15, 'income', 'Advance tax', 'Standard instalment schedule. Cumulative target of ' + target + '% of annual advance tax, including prior instalments.');
    if (m === 7) add(31, 'income', 'Business income tax return', 'For eligible non-audit business or professional cases for ' + year + '.');
    // Circular 07/2026 applies to the specified AY 2026–27 cases only.
    if (y === 2026) {
      if (m === 9) add(21, 'income', 'Tax audit report', 'Extended date for cases covered by Circular 07/2026, assessment year 2026–27.');
      if (m === 10) add(21, 'income', 'Income tax return · audit cases', 'Extended date for cases covered by Circular 07/2026, assessment year 2026–27.');
    } else {
      if (m === 8) add(30, 'income', 'Tax audit report', 'For ' + year + ' cases with the usual 31 October return deadline.');
      if (m === 9) add(31, 'income', 'Income tax return · audit cases', 'Standard deadline for companies and applicable audit cases for ' + year + ', excluding special reporting cases.');
    }
    return events.sort((a,b) => a.day - b.day);
  }

  function eventDownload(date, title) {
    const day = date.replaceAll('-', '');
    const file = day + '-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const rows = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Aditya Bansal and Associates//Compliance Calendar//EN',
      'BEGIN:VEVENT','UID:' + file + '@aba-compliance.local','DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + day, 'SUMMARY:Check due date - ' + title,
      'DESCRIPTION:Typical date. Verify government notifications before filing.',
      'END:VEVENT','END:VCALENDAR',''];
    return '<a class="text-link" download="' + file + '.ics" href="data:text/calendar;charset=utf-8,' +
      encodeURIComponent(rows.join('\r\n')) + '" aria-label="Add ' + title + ' to calendar">Add to calendar</a>';
  }

  function calendar() {
    const grid = $('#days'), filter = $('#tax'), frequency = $('#gst');
    let currentPage, selected, events;
    visible($('#calendar'), true);
    const disclosure = $('#filter-button');
    disclosure.addEventListener('click', () => {
      disclosure.setAttribute('aria-expanded', !expanded(disclosure));
    });
    function showEvents() {
      visible($('#all-days'), selected !== null);
      const month = months[currentPage % 12];
      $('#due-label').textContent = selected ? selected + ' ' + month : 'Due dates in ' + month;
      grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.day) === selected));
      const list = events.filter(e => selected === null || e.day === selected);
      $('#event-list').innerHTML = list.map(e => {
        const date = Math.floor(currentPage / 12) + '-' + pad(currentPage % 12 + 1) + '-' + pad(e.day);
        return '<div class="event"><time datetime="' + date + '"><b>' + pad(e.day) + '</b>' + month.slice(0,3) +
          '</time><div><h3>' + e.title + '</h3><p>' + e.note + '</p>' + eventDownload(date,e.title) + '</div></div>';
      }).join('') || '<p>No dates for this filter in the selected month. Try another month or choose all obligations.</p>';
    }
    function render(position) {
      currentPage = position;
      selected = null;
      events = obligations(position,frequency.value,filter.value);
      frequency.disabled = !['all','gst'].includes(filter.value);
      $('#filter-summary').textContent = filter.selectedOptions[0].text +
        (frequency.disabled ? '' : frequency.value === 'monthly' ? ' · Monthly GST' : ' · Delhi QRMP');
      const y = Math.floor(position / 12), m = position % 12;
      const blank = (new Date(y,m,1).getDay() + 6) % 7;
      const length = new Date(y,m+1,0).getDate();
      const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
      let html = '<thead><tr>' + days.map(s => '<th scope="col">' + s + '</th>').join('') + '</tr></thead><tbody>';
      for (let row=0; row < Math.ceil((blank + length)/7); row++) {
        html += '<tr>';
        for (let cell=0; cell < 7; cell++) {
          const d = 1 + row * 7 + cell - blank;
          if (d < 1 || d > length) { html += '<td></td>'; continue; }
          const here = position === current && d === today ? ' aria-current="date"' : '';
          const titles = events.filter(e => e.day === d).map(e => e.title);
          const label = d + ' ' + monthName(position) + ', ' + titles.join(', ');
          html += '<td>' + (titles.length
            ? '<button type="button"' + here + ' data-day="' + d + '" aria-label="' + label + '" aria-controls="event-list">' + d + '</button>'
            : '<span' + here + '>' + d + '</span>') + '</td>';
        }
        html += '</tr>';
      }
      grid.innerHTML = html + '</tbody>';
      showEvents();
    }
    const go = pager(current, 2026 * 12 + 3, Math.max(2028 * 12 + 2, current + 12), render);
    $('#current').addEventListener('click', () => go(current));
    filter.addEventListener('change', () => render(currentPage));
    frequency.addEventListener('change', () => render(currentPage));
    grid.addEventListener('click', e => {
      const day = e.target.closest('button');
      if (!day) return;
      selected = selected === +day.dataset.day ? null : +day.dataset.day;
      showEvents();
    });
    $('#all-days').addEventListener('click', () => {
      const previous = grid.querySelector('[aria-pressed=true]');
      selected = null;
      showEvents();
      if (previous) previous.focus();
    });
  }
  if ($('#calendar')) calendar();
})();


/* Scroll reveal and number counters */
(function(){
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce||!('IntersectionObserver' in window))return;
  document.documentElement.classList.add('js-motion');
  var sel='.section-intro,.svc-card,.ind-grid li,.tech-flow li,.tech-points li,.basics article,.steps li,.res-grid a,.copy>h2,.copy .subs li,.copy .proc li,.aside,.split>*,.content-pair>*,.stats dl>div,.invite .wrap,.rows details,.gallery figure';
  var els=document.querySelectorAll(sel);
  els.forEach(function(el){
    el.classList.add('reveal');
    var sibs=Array.prototype.filter.call(el.parentNode.children,function(s){return s.matches(sel)});
    el.style.setProperty('--d',Math.min(sibs.indexOf(el),6)*0.08+'s');
  });
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}});
  },{threshold:.12,rootMargin:'0px 0px -40px 0px'});
  els.forEach(function(el){io.observe(el)});
  var nums=document.querySelectorAll('.stats dd');
  var co=new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(!e.isIntersecting)return;co.unobserve(e.target);
      var el=e.target,m=el.textContent.match(/^(\d+)(.*)$/);if(!m)return;
      var end=+m[1],suf=m[2],t0=null,dur=1600;
      function step(t){if(!t0)t0=t;var p=Math.min((t-t0)/dur,1),v=1-Math.pow(1-p,3);el.textContent=Math.round(end*v)+suf;if(p<1)requestAnimationFrame(step)}
      el.textContent='0'+suf;requestAnimationFrame(step);
    });
  },{threshold:.5});
  nums.forEach(function(n){co.observe(n)});
})();
