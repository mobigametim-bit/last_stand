(() => {
  'use strict';

  const config = window.LAST_STAND_GAMEPUSH_CONFIG || {};
  const projectId = String(config.projectId || '').trim();
  const publicToken = String(config.publicToken || '').trim();

  // The game remains fully playable without GamePush credentials.
  if (!projectId || !publicToken) {
    console.info('LAST STAND: GamePush is not configured yet. Add Project ID and Public Token to gamepush-config.js.');
    return;
  }

  const sdkUrls = [
    'https://gs.eponesh.com/sdk/game-score.js',
    'https://s3.gamepush.com/files/gs/sdk/game-score.js',
    'https://s3-eu.gamepush.com/sdk/game-score.js',
    'https://gamepush.com/sdk/game-score.js'
  ];

  function setStickyVisible(visible) {
    if (visible) {
      const configuredHeight = Number(config.stickyHeightPx);
      const height = Number.isFinite(configuredHeight)
        ? Math.min(180, Math.max(50, configuredHeight))
        : 110;
      document.documentElement.style.setProperty('--last-stand-sticky-height', height + 'px');
      document.body.classList.add('gp-sticky-visible');
    } else {
      document.body.classList.remove('gp-sticky-visible');
    }
  }

  window.onGPInit = async (gp) => {
    if (!gp || !gp.ads) {
      console.warn('LAST STAND: GamePush initialized without the ads manager.');
      return;
    }

    // Expose only the two ad operations used by the game.
    window.lastStandAds = {
      get isFullscreenAvailable() {
        return Boolean(gp.ads && gp.ads.isFullscreenAvailable);
      },
      async showFullscreen() {
        if (!gp.ads || !gp.ads.isFullscreenAvailable) return false;
        return gp.ads.showFullscreen({ showCountdownOverlay: true });
      }
    };

    // GamePush recommends waiting for player synchronization before using SDK services.
    try {
      if (gp.player && gp.player.ready) await gp.player.ready;
    } catch (error) {
      console.warn('LAST STAND: GamePush player sync failed; ads will still be attempted.', error);
    }

    try {
      gp.ads.on('sticky:render', () => setStickyVisible(true));
      gp.ads.on('sticky:close', () => setStickyVisible(false));

      if (gp.ads.isStickyAvailable) {
        await gp.ads.showSticky();
        if (gp.ads.isStickyPlaying) setStickyVisible(true);
      } else {
        console.info('LAST STAND: sticky banner is not available on this platform/session.');
      }
    } catch (error) {
      console.warn('LAST STAND: sticky banner could not be shown.', error);
      setStickyVisible(false);
    }
  };

  function loadSdk(index) {
    if (index >= sdkUrls.length) {
      console.warn('LAST STAND: all GamePush SDK endpoints failed to load.');
      return;
    }

    const script = document.createElement('script');
    script.async = true;
    const query = '?projectId=' + encodeURIComponent(projectId)
      + '&publicToken=' + encodeURIComponent(publicToken)
      + '&callback=onGPInit';
    script.src = sdkUrls[index] + query;
    script.onerror = () => {
      script.remove();
      loadSdk(index + 1);
    };
    document.head.appendChild(script);
  }

  loadSdk(0);
})();
