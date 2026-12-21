/* ===== Photorium UI Simplification & Clean Organization Helper ===== */

(function () {
  'use strict';

  function initUiSimplification() {
    const devPanel = document.getElementById('p');
    if (!devPanel || document.getElementById('sg-develop-mode-bar')) return;

    // Add Essential vs Pro Studio toggle bar at the top of the Develop panel
    const modeBar = document.createElement('div');
    modeBar.id = 'sg-develop-mode-bar';
    modeBar.innerHTML = `
      <span><b>Workspace View:</b> <span id="sg-mode-label">Essential Focus</span></span>
      <div>
        <button type="button" id="sg-mode-ess" class="active">Essential</button>
        <button type="button" id="sg-mode-pro">Full Pro Studio</button>
      </div>
    `;
    devPanel.insertBefore(modeBar, devPanel.firstChild);

    const btnEss = document.getElementById('sg-mode-ess');
    const btnPro = document.getElementById('sg-mode-pro');
    const label = document.getElementById('sg-mode-label');

    function setMode(mode, fromAcademy) {
      const isEss = mode === 'ess';
      btnEss.classList.toggle('active', isEss);
      btnEss.setAttribute('aria-pressed', isEss ? 'true' : 'false');
      btnPro.classList.toggle('active', !isEss);
      btnPro.setAttribute('aria-pressed', !isEss ? 'true' : 'false');
      label.textContent = isEss ? 'Essential Focus' : 'Full Pro Studio';
      devPanel.classList.toggle('sg-essential-mode', isEss);
      if (!isEss) {
        if (!fromAcademy && window.sgOnboardingAcademy && typeof window.sgOnboardingAcademy.setUiMode === 'function') {
          window.sgOnboardingAcademy.setUiMode('pro', true);
        }
        const expandIds = ['lrc-sec-cg', 'lrc-sec-hsl', 'rzd', 'upd'];
        expandIds.forEach((id) => {
          const el = document.getElementById(id);
          if (el && el.tagName === 'DETAILS') el.open = true;
        });
      }
      const stEl = document.getElementById('st');
      if (stEl) {
        stEl.textContent = isEss
          ? 'Workspace View: Essential Focus (streamlined core tools).'
          : 'Workspace View: Full Pro Studio (all darkroom racks active).';
      }
    }

    btnEss.addEventListener('click', () => setMode('ess', false));
    btnPro.addEventListener('click', () => setMode('pro', false));

    const initialEss = document.body.dataset.uiMode === 'beginner';
    setMode(initialEss ? 'ess' : 'pro', true);

    window.sgUiSimplification = {
      setMode: (mode, fromAcademy) => setMode(mode, !!fromAcademy),
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUiSimplification);
  } else {
    setTimeout(initUiSimplification, 100);
  }
})();
