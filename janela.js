
// Treat the timestamps printed in the CSV as wall-clock values in both languages.
const windowDay = 86400000;
const dayOf = instant => Math.floor(instant / windowDay) * windowDay;

function typedDay(value, referenceDay, commit) {
  const text = value.trim();
  let year, month, day;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    [, year, month, day] = iso;
  } else {
    const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text) ||
                  /^(\d{2})(\d{2})(\d{4})$/.exec(text);
    if (parts) {
      year = parts[3];
      [day, month] = language === 'pt' ? parts.slice(1,3) : [parts[2], parts[1]];
    } else if (commit && /^\d{1,2}$/.test(text) && Number.isFinite(referenceDay)) {
      const reference = new Date(referenceDay);
      year = reference.getUTCFullYear();
      month = reference.getUTCMonth() + 1;
      day = text;
    } else return NaN;
  }
  return clockValue(year + '-' + month + '-' + day + ' 00:00');
}

function typedTime(value) {
  const text = value.trim();
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text) ||
                /^(\d{2})(\d{2})(\d{2})?$/.exec(text);
  if (!match) return NaN;
  const hour = Number(match[1]), minute = Number(match[2]), second = Number(match[3] || 0);
  return hour < 24 && minute < 60 && second < 60 ? ((hour * 60 + minute) * 60 + second) * 1000 : NaN;
}

function windowField(id, getLimits, onEdit) {
  const root = document.getElementById(id);
  const [date, time] = root.querySelectorAll('input');
  const picker = root.querySelector('button');
  let referenceDay = NaN;
  function instant() {
    return typedDay(date.value, referenceDay, false) + typedTime(time.value);
  }
  function setDay(day) {
    referenceDay = day;
    date.value = Number.isFinite(day) ? formats.date.format(day) : '';
  }
  function set(value) {
    setDay(dayOf(value));
    time.value = Number.isFinite(value) ? fieldTime(value).slice(11) : '';
  }
  function normalize(target) {
    if (target === date) {
      const day = typedDay(date.value, referenceDay, true);
      if (Number.isFinite(day)) setDay(day);
    } else if (target === time) {
      const offset = typedTime(time.value);
      if (Number.isFinite(offset)) time.value = fieldTime(offset).slice(11);
    }
  }
  root.oninput = () => onEdit();
  root.addEventListener('focusout', event => {
    const before = instant();
    normalize(event.target);
    if (!Object.is(before, instant())) onEdit();
  });
  root.onkeydown = event => {
    if (event.key === 'Enter' && (event.target === date || event.target === time)) {
      const before = instant();
      normalize(event.target);
      if (!Object.is(before, instant())) onEdit();
    }
  };
  picker.onclick = () => {
    const limits = getLimits();
    if (!limits || limits.max < limits.min) return;
    const selected = typedDay(date.value, referenceDay, true);
    pickWindowDay(selected, limits, day => {
      const before = instant();
      setDay(day);
      if (!Object.is(before, instant())) onEdit();
    });
  };
  return {
    instant, set, setDay,
    getDay: () => typedDay(date.value, referenceDay, false),
    markInvalid(invalid) {
      for (const input of [date, time]) input.setAttribute('aria-invalid', String(invalid));
    },
    enable(enabled) {
      date.disabled = time.disabled = !enabled;
      const limits = enabled && getLimits();
      picker.disabled = !limits || limits.max < limits.min;
    }
  };
}

function pickWindowDay(selected, limits, select) {
  const dialog = document.getElementById('windowCalendar');
  const days = document.getElementById('calendarDays');
  const previous = document.getElementById('calendarPrev'), next = document.getElementById('calendarNext');
  const first = dayOf(limits.min), last = dayOf(limits.max);
  const locale = document.documentElement.lang;
  const monthName = new Intl.DateTimeFormat(locale, {year:'numeric', month:'long', timeZone:'UTC'});
  const weekday = new Intl.DateTimeFormat(locale, {weekday:'short', timeZone:'UTC'});
  let focused = Math.max(first, Math.min(last, Number.isFinite(selected) ? selected : first));
  const shiftMonth = (day, step) => {
    const d = new Date(day);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + step, 1);
  };
  function show(day) {
    focused = Math.min(last, Math.max(first, day));
    const month = shiftMonth(focused, 0), after = shiftMonth(focused, 1);
    document.getElementById('calendarMonth').textContent = monthName.format(month);
    previous.disabled = month <= first;
    next.disabled = after > last;
    days.replaceChildren();
    for (let day = month; day < after; day += windowDay) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.textContent = new Date(day).getUTCDate();
      if (day === month) cell.style.gridColumnStart = String(new Date(day).getUTCDay() + 1);
      cell.disabled = day < first || day > last;
      cell.tabIndex = day === focused ? 0 : -1;
      cell.setAttribute('aria-label', formats.date.format(day));
      cell.setAttribute('aria-pressed', String(day === selected));
      cell.onclick = () => { dialog.close(); select(day); };
      days.append(cell);
    }
    if (dialog.open) days.querySelector('[tabindex="0"]').focus();
  }
  const weekdays = document.getElementById('calendarWeek');
  weekdays.replaceChildren();
  for (let i = 0; i < 7; i++) {
    const label = document.createElement('span');
    label.textContent = weekday.format(Date.UTC(2024, 0, 7 + i));
    weekdays.append(label);
  }
  previous.onclick = () => show(shiftMonth(focused, -1));
  next.onclick = () => show(shiftMonth(focused, 1));
  days.onkeydown = event => {
    const steps = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7};
    if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      show(focused + steps[event.key] * windowDay);
    }
  };
  show(focused);
  dialog.showModal();
  days.querySelector('[tabindex="0"]').focus();
}

