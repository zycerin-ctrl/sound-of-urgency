'use strict';

const duration = 60;
const price = 24;
const couponValue = 10;

const screens = [
  'intro',
  'product',
  'cart',
  'checkout',
  'complete'
];

const element = id => document.getElementById(id);
const money = amount => '£' + amount.toFixed(2);
const coupon = element('coupon');

let deadline = 0;
let lastSecond = duration;
let claimed = false;
let timer;
let audio;
let soundEnabled = false;
let selectedSoundMode = false;
let motionPaused = false;

const activeNotes = new Set();


function showScreen(screen) {

  for (const id of screens) {
    element(id).hidden = id !== screen;
  }

  const offer = element('offer');

  if (screen === 'product') {
    element('product-offer').appendChild(offer);

  } else if (screen === 'cart') {
    element('cart-offer').appendChild(offer);

  } else if (screen === 'checkout') {
    element('checkout-offer').appendChild(offer);

  } else {
    element(screen).before(offer);
  }

  offer.hidden =
    screen === 'intro' || screen === 'complete';

  element('sound-toggle').hidden =
    !selectedSoundMode ||
    screen === 'intro' ||
    screen === 'complete';

  updateSoundButton();

  element('exit-experience').hidden =
  screen === 'intro' || screen === 'complete';

  element(screen).querySelector('h1').focus();

}



function secondsLeft() {

  return Math.max(
    0,
    Math.ceil((deadline - Date.now()) / 1000)
  );

}

function currentDiscount(seconds) {
  return claimed && seconds > 0 ? couponValue : 0;
}



function playNote(frequency, delay = 0, length = 0.17) {

  if (!soundEnabled || !audio ||
      audio.state !== 'running') return;

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + delay;

  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0.001, start);

  gain.gain.linearRampToValueAtTime(
    0.18, start + 0.015
  );

  gain.gain.exponentialRampToValueAtTime(
    0.001, start + length
  );

  oscillator.connect(gain).connect(audio.destination);

  activeNotes.add(oscillator);

  oscillator.onended = () => {
    activeNotes.delete(oscillator);
    oscillator.disconnect();
    gain.disconnect();
  };

  oscillator.start(start);
  oscillator.stop(start + length);

}

function playReminder() {

  playNote(660, 0, 0.17);
  playNote(880, 0.20, 0.17);

}

function stopSounds() {

  for (const note of activeNotes) {
    try {
      note.stop();
    } catch {}
  }

  activeNotes.clear();

}


function updateSoundButton() {

  const button = element('sound-toggle');

  button.textContent =
    soundEnabled ? 'Sound on' : 'Sound off';

  button.setAttribute(
    'aria-pressed',
    String(soundEnabled)
  );

}


element('sound-toggle').onclick = () => {

  if (!selectedSoundMode) return;

  soundEnabled = !soundEnabled;

  if (!soundEnabled) {

    stopSounds();

  } else if (audio && audio.state === 'suspended') {

    audio.resume().catch(() => {
      soundEnabled = false;
      updateSoundButton();
    });

  }

  updateSoundButton();

};


function updateOffer(seconds) {

  const clock =
    Math.floor(seconds / 60).toString().padStart(2, '0')
    + ':' +
    (seconds % 60).toString().padStart(2, '0');

  element('clock').textContent = clock;
  element('dialog-clock').textContent = clock;

  const discount = currentDiscount(seconds);
  const total = price - discount;

  const description =
    coupon.querySelector('.coupon-description');

  if (seconds === 0) {

    element('coupon-status').textContent =
      'Coupon expired. Original price restored.';

    element('coupon-title').textContent =
      'Your offer has expired';

    element('claim').textContent =
      'Continue Shopping →';

    if (description) {
      description.textContent =
        'You can continue shopping at the original price.';
    }

  } else {

    element('coupon-status').textContent =
      '£10 coupon automatically applied.';

    element('coupon-title').textContent =
      'Coupon successfully applied!';

    element('claim').textContent =
      'Shop Now →';

    if (description) {
      description.textContent =
        'Your exclusive discount is available for a limited time.';
    }

  }


  element('discount').textContent =
    discount > 0 ? '−' + money(discount) : money(0);

  element('total').textContent = money(total);

  element('cart-discount').textContent =
    discount > 0 ? '−' + money(discount) : money(0);

  element('cart-total').textContent = money(total);

  const productPrice =
    element('product').querySelector('.price');

  if (discount > 0) {

    productPrice.innerHTML =
      '<span class="original-price">' +
      money(price) +
      '</span> ' +
      '<span class="sale-price">' +
      money(total) +
      '</span>';

  } else {

    productPrice.textContent = money(price);

  }

}



function tick() {

  const seconds = secondsLeft();

  if (seconds === lastSecond) return;

  lastSecond = seconds;

  updateOffer(seconds);

  if (seconds === 0) {

    clearInterval(timer);
    stopSounds();

  } else if (seconds <= 5) {

    playNote(820, 0, 0.12);

  } else if (seconds % 10 === 0) {

    playReminder();

  }

}


async function startTrial(withSound) {

  if (withSound) {

    try {

      audio ??= new AudioContext();
      await audio.resume();

    } catch {

      element('audio-message').textContent =
        'Sound is unavailable. You can try Silent Mode.';

      return;

    }

  }

  clearInterval(timer);
  stopSounds();

  selectedSoundMode = withSound;
  soundEnabled = withSound;

  claimed = true;
  lastSecond = duration;

  deadline = Date.now() + duration * 1000;

  updateOffer(duration);
  showScreen('product');

  coupon.showModal();

  playReminder();

  timer = setInterval(tick, 100);

}


element('silent').onclick = () => startTrial(false);

element('sound').onclick = async () => {

  element('silent').disabled = true;
  element('sound').disabled = true;

  try {

    await startTrial(true);

  } finally {

    element('silent').disabled = false;
    element('sound').disabled = false;

  }

};


element('claim').onclick = () => {

  updateOffer(secondsLeft());
  coupon.close();

};



element('add').onclick = () => {

  element('add').textContent = 'View Bag →';
  showScreen('cart');

};

element('checkout-button').onclick = () => {

  updateOffer(secondsLeft());
  showScreen('checkout');

};

element('back-product').onclick = () => {
  showScreen('product');
};

element('back-cart').onclick = () => {
  showScreen('cart');
};



element('order').onclick = () => {

  const discount = currentDiscount(secondsLeft());
  const finalTotal = price - discount;

  clearInterval(timer);

  soundEnabled = false;
  stopSounds();

  if (audio && audio.state === 'running') {
    audio.suspend();
  }

  element('final-discount').textContent =
    discount > 0 ? '−' + money(discount) : money(0);

  element('receipt').textContent = money(finalTotal);

  if (selectedSoundMode) {

    element('reflection-question').textContent =
      'What role, if any, did the sound notifications play in how quickly you made your shopping decision?';

  } else {

    element('reflection-question').textContent =
      'How, if at all, did the visual countdown influence the pace of your shopping decisions?';

  }

  showScreen('complete');

};



function resetExperience() {

  clearInterval(timer);
  stopSounds();

  claimed = false;
  soundEnabled = false;
  selectedSoundMode = false;

  deadline = 0;
  lastSecond = duration;

  if (coupon.open) {
    coupon.close();
  }

  if (audio && audio.state === 'running') {
    audio.suspend();
  }

  element('add').textContent = 'Add to Bag →';
  element('audio-message').textContent = '';

  showScreen('intro');

}

element('restart').onclick = resetExperience;

element('exit-experience').onclick = resetExperience;


const hero = document.querySelector('.hero');
const pauseButton = element('pause-motion');

const reducedMotion =
  window.matchMedia('(prefers-reduced-motion: reduce)');

pauseButton.setAttribute('aria-pressed', 'false');

pauseButton.onclick = () => {

  motionPaused = !motionPaused;

  hero.classList.toggle(
    'motion-paused',
    motionPaused
  );

  pauseButton.textContent =
    motionPaused ? 'Resume animation' : 'Pause animation';

  pauseButton.setAttribute(
    'aria-pressed',
    String(motionPaused)
  );

};

function updateMotionPreference() {

  pauseButton.hidden = reducedMotion.matches;

}

updateMotionPreference();

reducedMotion.addEventListener(
  'change',
  updateMotionPreference
);
