import { getAccount, signInWithGoogle, signOut, onAccount } from './account.js?v=10';
import { track } from './analytics.js';

const $ = (id) => document.getElementById(id);

export function createAuthUI({ getPinCount, onAuthChange, onAfterSignup, onToast } = {}) {
  const modal = $('signup');
  const accountBlock = $('signup-account');
  const gate = $('pin-gate');
  const gateCount = $('gate-count');
  const accountBtn = $('btn-account');
  const pinBtn = $('btn-pin');
  const googleBtn = $('su-google');
  const prompt = $('signup-prompt');
  const statusEl = $('su-status');

  let pendingReason = null;
  let gateDismissed = false;
  let gateTimer = null;

  function clearGateTimer() {
    if (gateTimer) {
      clearTimeout(gateTimer);
      gateTimer = null;
    }
  }

  function scheduleGateHide() {
    clearGateTimer();
    if (!gate || signedIn || gateDismissed || gate.hidden) return;
    gate.classList.remove('fade');
    gateTimer = setTimeout(() => {
      gate.classList.add('fade');
      gateTimer = setTimeout(() => {
        gateDismissed = true;
        render();
      }, 700);
    }, 6000);
  }
  let signedIn = false;

  function render() {
    const account = getAccount();
    const was = signedIn;
    signedIn = !!account;

    if (googleBtn) googleBtn.hidden = signedIn;
    if (prompt) prompt.hidden = signedIn;
    if (accountBlock) accountBlock.hidden = !signedIn;
    if (account) {
      const nameEl = $('su-account-name');
      const emailEl = $('su-account-email');
      if (nameEl) nameEl.textContent = account.name;
      if (emailEl) emailEl.textContent = account.email;
      const avatarEl = $('su-avatar');
      if (avatarEl) {
        if (account.avatar) {
          avatarEl.src = account.avatar;
          avatarEl.hidden = false;
        } else {
          avatarEl.removeAttribute('src');
          avatarEl.hidden = true;
        }
      }
    }

    const count = getPinCount ? getPinCount() : 0;
    if (gateCount) {
      gateCount.textContent = `${count} ${count === 1 ? 'person' : 'people'} pinned`;
    }
    if (gate) {
      gate.hidden = signedIn || gateDismissed;
      if (gate.hidden) {
        clearGateTimer();
        gate.classList.remove('fade');
      } else if (!gateTimer) {
        scheduleGateHide();
      }
    }

    if (accountBtn) {
      const nameEl = $('account-name');
      const avatarEl = $('account-avatar');
      const emojiEl = $('account-emoji');
      if (nameEl) nameEl.textContent = signedIn ? account.name : 'Join';
      if (avatarEl) {
        if (signedIn && account.avatar) {
          avatarEl.src = account.avatar;
          avatarEl.hidden = false;
        } else {
          avatarEl.removeAttribute('src');
          avatarEl.hidden = true;
        }
      }
      if (emojiEl) emojiEl.hidden = !!(signedIn && account.avatar);
    }
    if (pinBtn) {
      const span = pinBtn.querySelector('span');
      if (span) span.textContent = signedIn ? 'Pin yourself' : 'Drop a pin';
    }

    if (was !== signedIn) {
      if (onAuthChange) onAuthChange(signedIn);
      if (signedIn) {
        if (onAfterSignup) onAfterSignup(pendingReason);
        if (onToast) onToast(`Welcome, ${account.name}. The pins are yours.`);
      }
    }
  }

  function openSignup({ reason = null } = {}) {
    pendingReason = reason;
    render();
    modal.hidden = false;
    track('signup_open', { reason: reason || 'account' });
  }

  function closeSignup() {
    modal.hidden = true;
  }

  accountBtn.addEventListener('click', () => openSignup({ reason: 'account' }));
  $('signup-close').addEventListener('click', closeSignup);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeSignup();
  });

  $('gate-join').addEventListener('click', () => openSignup({ reason: 'gate' }));
  $('gate-close').addEventListener('click', () => {
    gateDismissed = true;
    render();
  });

  if (gate) {
    gate.addEventListener('pointerenter', () => {
      clearGateTimer();
      gate.classList.remove('fade');
    });
    gate.addEventListener('pointerleave', () => {
      if (!gate.hidden && !signedIn && !gateDismissed) scheduleGateHide();
    });
  }

  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      if (statusEl) statusEl.textContent = 'Opening Google…';
      track('signin_google', { reason: pendingReason || 'account' });
      try {
        await signInWithGoogle();
      } catch (e) {
        if (statusEl) statusEl.textContent = e.message || 'Could not start Google sign-in.';
      }
    });
  }

  $('su-signout').addEventListener('click', async () => {
    await signOut();
    render();
    closeSignup();
    if (onToast) onToast('Signed out. The pins are hidden again.');
    track('signout');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeSignup();
  });

  onAccount(() => render());
  render();

  return {
    openSignup,
    closeSignup,
    refresh: render,
    isSignedIn: () => !!getAccount(),
  };
}
