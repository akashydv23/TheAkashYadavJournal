const menu = document.querySelector('#menu');
const sections = [...document.querySelectorAll('#sections a')];
const dialog = document.querySelector('dialog');
const story = document.querySelector('#story');

menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

function highlightSection() {
  const reached = sections.filter(link => document.querySelector(link.hash).getBoundingClientRect().top <= 110);
  let active = reached.at(-1);
  // Products and skills share a row on desktop.
  if (active?.hash === '#skills' && matchMedia('(min-width:971px)').matches && location.hash !== '#skills') {
    active = sections[0];
  }
  if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) active = sections.at(-1);
  for (const link of sections) {
    if (link === (active || sections[0])) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', highlightSection, { passive: true });
window.addEventListener('resize', highlightSection);
window.addEventListener('hashchange', highlightSection);
highlightSection();

for (const button of document.querySelectorAll('[data-open]')) {
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => {
    story.replaceChildren(document.getElementById(button.dataset.open).content.cloneNode(true));
    story.querySelector('h2').id = 'story-title';
    if (button.dataset.open === 'epsilon') {
      updateEligibility(story.querySelector('.limits button'));
      history.replaceState(null, '', '#epsilon');
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
document.querySelector('#dismiss').onclick = () => dialog.close();
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  // A queued close event may arrive after another study has opened.
  if (dialog.open) return;
  if (story.querySelector('#anime-x') && location.hash === '#epsilon') {
    history.replaceState(null, '', '#strategy');
  }
  story.replaceChildren();
});

function showLinkedCase() {
  if (location.hash === '#epsilon' && !dialog.open) {
    document.querySelector('#strategy').scrollIntoView({ behavior: 'instant' });
    document.querySelector('[data-open="epsilon"]').click();
  } else if (location.hash !== '#epsilon' && story.querySelector('#anime-x')) {
    dialog.close();
  }
}
window.addEventListener('hashchange', showLinkedCase);
showLinkedCase();

// Each scenario changes one filter on the same set of matched titles.
function updateEligibility(button) {
  const counts = Array.from(button.parentElement.children, option => Number(option.dataset.count));
  const baseline = counts[0];
  const maximum = Math.max(...counts);
  const count = Number(button.dataset.count);
  const gain = count - baseline;
  const result = story.querySelector('.scenario');
  result.querySelector('strong').textContent = count.toLocaleString('en-IN');
  result.querySelector('b').textContent = gain
    ? `+${gain} (+${(100 * gain / baseline).toFixed(1)}%)`
    : 'Baseline';
  result.style.setProperty('--base', (100 * baseline / maximum) + '%');
  result.style.setProperty('--gain', (100 * gain / maximum) + '%');
}

story.addEventListener('input', event => {
  if (event.target.type === 'range') {
    event.target.parentElement.style.setProperty('--pos', event.target.value + '%');
  }
});
story.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'correct') {
    const word = story.querySelector('mark');
    const corrected = word.textContent === 'स्वागत';
    word.textContent = corrected ? 'स्वाग्त' : 'स्वागत';
    button.textContent = corrected ? 'Apply correction' : 'Undo correction';
  }
  if (button.id === 'theme') {
    const dark = story.querySelector('#sample').classList.toggle('dark');
    button.setAttribute('aria-pressed', dark);
  }
  const choices = button.closest('.choices');
  if (!choices) return;
  for (const option of choices.children) option.setAttribute('aria-pressed', option === button);
  if (button.hasAttribute('aria-controls')) {
    for (const option of choices.children) {
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== button;
    }
  } else if (button.dataset.count) {
    updateEligibility(button);
  } else if (button.dataset.img) {
    const link = choices.nextElementSibling;
    link.href = 'assets/' + button.dataset.img;
    link.firstElementChild.src = link.href;
    link.firstElementChild.alt = button.textContent + ', open full size';
  } else if (choices.id === 'mode') {
    story.querySelector('#sample small').textContent = button === choices.firstElementChild
      ? 'Sample · Capture via official X embed' : 'Sample · Recreation from post text';
  }
});

const copy = document.querySelector('#copy');
const address = document.querySelector('.contact-row a');
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(address.textContent);
    copy.textContent = 'Copied!';
  } catch {
    window.getSelection().selectAllChildren(address);
    copy.textContent = 'Email selected';
  }
  setTimeout(() => { copy.textContent = 'Copy email'; }, 2400);
};

story.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('button');
  const data = Object.fromEntries(new FormData(form));
  submit.disabled = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch('https://formsubmit.co/ajax/' + address.textContent, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...data, _subject: 'Portfolio message from ' + data.name }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok || String((await response.json()).success) !== 'true') throw Error();
    form.reset();
    status.textContent = 'FormSubmit accepted your message for forwarding.';
  } catch {
    status.textContent = 'Delivery unconfirmed. Send via your email app below.';
    form.querySelector('a').href = address.href + '?subject=' + encodeURIComponent('Portfolio message from ' + data.name)
      + '&body=' + encodeURIComponent([data.message, data.name, data.email, data.phone].join('\n'));
  } finally {
    submit.disabled = false;
  }
});
