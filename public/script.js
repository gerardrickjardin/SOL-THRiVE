var triggerThriveHaptic = function (durationOrPattern = 15) {
    try {
        if (
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return false;
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            let pattern = 15;
            if (typeof durationOrPattern === 'number' && Number.isFinite(durationOrPattern) && durationOrPattern >= 0) {
                pattern = durationOrPattern;
            } else if (typeof durationOrPattern === 'string' && durationOrPattern.trim() !== '' && Number.isFinite(Number(durationOrPattern)) && Number(durationOrPattern) >= 0) {
                pattern = Number(durationOrPattern);
            } else if (Array.isArray(durationOrPattern)) {
                const valid = durationOrPattern.filter(n => typeof n === 'number' && Number.isFinite(n) && n >= 0);
                if (valid.length > 0) pattern = valid;
            }
            const res = navigator.vibrate(pattern);
            return res !== false;
        }
    } catch (_) {
        // Silently no-op on browsers/platforms without Web Vibration API support
    }
    return false;
};

if (typeof window !== 'undefined') {
    window.triggerThriveHaptic = triggerThriveHaptic;
}

var fireThriveHaptic = function (durationOrPattern = 15) {
    try {
        if (typeof window !== 'undefined' && typeof window.triggerThriveHaptic === 'function') {
            return window.triggerThriveHaptic(durationOrPattern);
        }
        return triggerThriveHaptic(durationOrPattern);
    } catch (_) {
        return false;
    }
};

const initThriveUI = () => {
    // Click & Keyboard-Accessible Resources Dropdown Logic (Desktop & Mobile Drawer)
    const clickDropdowns = Array.from(document.querySelectorAll('.dropdown.resources-dropdown'));
    const closeClickDropdowns = (exceptDropdown = null, restoreToggleFocus = false) => {
        clickDropdowns.forEach(dd => {
            if (dd === exceptDropdown) return;
            const wasOpen = dd.classList.contains('open');
            dd.classList.remove('open');
            const toggle = dd.querySelector(':scope > .dropdown-toggle');
            if (toggle) {
                toggle.setAttribute('aria-expanded', 'false');
                if (restoreToggleFocus && wasOpen && dd.contains(document.activeElement)) {
                    toggle.focus();
                }
            }
        });
    };

    clickDropdowns.forEach(dd => {
        const toggle = dd.querySelector(':scope > .dropdown-toggle');
        if (!toggle) return;
        const getMenuItems = () => Array.from(dd.querySelectorAll('.dropdown-content a'));

        toggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const willOpen = !dd.classList.contains('open');
            closeClickDropdowns(dd);
            dd.classList.toggle('open', willOpen);
            toggle.setAttribute('aria-expanded', String(willOpen));
        });

        toggle.addEventListener('keydown', (e) => {
            const items = getMenuItems();
            if (!items.length) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                closeClickDropdowns(dd);
                dd.classList.add('open');
                toggle.setAttribute('aria-expanded', 'true');
                (e.key === 'ArrowDown' ? items[0] : items[items.length - 1]).focus();
            }
        });

        dd.addEventListener('keydown', (e) => {
            if (!dd.classList.contains('open')) return;
            const items = getMenuItems();
            const idx = items.indexOf(document.activeElement);
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeClickDropdowns(null, true);
                return;
            }
            if (!items.length || idx === -1) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                items[(idx + 1) % items.length].focus();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                items[(idx - 1 + items.length) % items.length].focus();
            } else if (e.key === 'Home') {
                e.preventDefault();
                items[0].focus();
            } else if (e.key === 'End') {
                e.preventDefault();
                items[items.length - 1].focus();
            }
        });

        dd.addEventListener('focusout', (e) => {
            if (!dd.classList.contains('open')) return;
            if (e.relatedTarget && !dd.contains(e.relatedTarget)) {
                dd.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            }
        });

        getMenuItems().forEach(item => {
            item.addEventListener('click', () => {
                dd.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            });
        });
    });

    document.addEventListener('click', (e) => {
        if (e.target && typeof e.target.closest === 'function' && !e.target.closest('.dropdown.resources-dropdown')) {
            closeClickDropdowns();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeClickDropdowns(null, true);
        }
    });

    // Hamburger Menu Logic
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-menu a');

    if (hamburger && navMenu) {
        const setDrawerState = (open, restoreFocus = false) => {
            navMenu.classList.toggle('open', open);
            hamburger.classList.toggle('open', open);
            hamburger.setAttribute('aria-expanded', String(open));
            if (!open) {
                closeClickDropdowns();
                if (restoreFocus) hamburger.focus();
            }
        };

        hamburger.setAttribute('aria-expanded', 'false');
        hamburger.addEventListener('click', () => {
            setDrawerState(!navMenu.classList.contains('open'));
        });

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                setDrawerState(false);
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && navMenu.classList.contains('open')) {
                setDrawerState(false, true);
            }
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth >= 1025 && navMenu.classList.contains('open')) {
                setDrawerState(false);
            }
        });
    }

    // Active Page & Section Highlighting in Desktop Navbar & Mobile Drawer
    const KNOWN_PAGE_SLUGS = new Set([
        'index',
        'lunch-and-learn',
        'clinical-ecosystem',
        'survey',
        'profile',
        'hope-survey',
        'approach',
        'how-to-use',
        'rebuilding-life-challenges',
        'employment-challenges',
        'mockup-landing',
        'funnel',
        'landingpage',
        'results',
        'classes',
        'schedule',
        'onboarding',
        'waiver'
    ]);

    const normalizePageSlug = (rawPath) => {
        const cleaned = String(rawPath || '')
            .split('?')[0]
            .split('#')[0]
            .replace(/\/+$/, '');
        const lastSegment = cleaned.split('/').pop() || '';
        const slug = lastSegment.replace(/\.html$/i, '').trim().toLowerCase();
        return slug || 'index';
    };

    const resolveCurrentPageSlug = (rawPathname, isCustomPathname = false) => {
        const rawStr = String(rawPathname || '').trim();
        const pathBeforeQueryHash = rawStr.split('?')[0].split('#')[0];
        const hasExplicitPath = Boolean(pathBeforeQueryHash);
        if (
            (!isCustomPathname || !hasExplicitPath) &&
            typeof document !== 'undefined' &&
            document.body &&
            (document.body.getAttribute('data-page') === '404' || document.body.classList.contains('error-404-page'))
        ) {
            return '404';
        }
        const effectivePath = hasExplicitPath
            ? pathBeforeQueryHash
            : (typeof window !== 'undefined' ? String(window.location?.pathname || '').split('?')[0].split('#')[0] : '');
        if (/\.html\/+/i.test(effectivePath)) {
            return '404';
        }
        const cleaned = effectivePath.replace(/\/+$/, '');
        if (!cleaned) {
            return 'index';
        }
        const segments = cleaned.replace(/^\/+/, '').split('/').filter(Boolean);
        const isHttpOrigin = typeof window !== 'undefined' && /^https?:$/i.test(window.location?.protocol || '');
        if ((isHttpOrigin || isCustomPathname) && segments.length > 1) {
            return '404';
        }
        const slug = normalizePageSlug(cleaned);
        if (slug === '404' || !KNOWN_PAGE_SLUGS.has(slug)) {
            return '404';
        }
        return slug;
    };

    const parseNavLinkHref = (rawHref, currentSlug) => {
        const trimmed = String(rawHref || '').trim();
        if (!trimmed || /^(javascript:|mailto:|tel:)/i.test(trimmed)) {
            return null;
        }
        if (/^https?:\/\//i.test(trimmed)) {
            try {
                const u = new URL(trimmed, window.location.origin);
                if (window.location.origin && window.location.origin !== 'null' && u.origin !== window.location.origin) {
                    return null;
                }
                return {
                    slug: normalizePageSlug(u.pathname),
                    hash: String(u.hash || '').toLowerCase()
                };
            } catch (_) {
                return null;
            }
        }
        if (trimmed.startsWith('#')) {
            return {
                slug: currentSlug,
                hash: trimmed.toLowerCase()
            };
        }
        const hashIdx = trimmed.indexOf('#');
        const pathPart = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
        const cleanPath = pathPart.split('?')[0].trim();
        const hashPart = hashIdx >= 0 ? trimmed.slice(hashIdx).toLowerCase() : '';
        return {
            slug: cleanPath ? normalizePageSlug(cleanPath) : currentSlug,
            hash: hashPart
        };
    };

    const updateActiveNavLinks = (customPathname, customHash) => {
        const isCustomPathname = typeof customPathname === 'string';
        const pathname = isCustomPathname ? customPathname : (window.location.pathname || '');
        let rawHash = '';
        if (typeof customHash === 'string') {
            rawHash = customHash;
        } else if (isCustomPathname) {
            const hashIdx = customPathname.indexOf('#');
            rawHash = hashIdx >= 0 ? customPathname.slice(hashIdx) : '';
        } else {
            rawHash = window.location.hash || '';
        }
        const currentSlug = resolveCurrentPageSlug(pathname, isCustomPathname);
        const currentHash = String(rawHash || '').trim().toLowerCase();
        const effectiveNavSlug = (currentSlug === 'results' || currentSlug === 'mockup-landing' || currentSlug === 'landingpage')
            ? 'funnel'
            : currentSlug;
        const is404Route = currentSlug === '404' || effectiveNavSlug === '404';

        const allNavLinks = Array.from(document.querySelectorAll(
            '.desktop-menu a, .nav-menu a, .nav-links a, .mobile-drawer a, .mobile-header-cta, .top-nav a, .challenge-switcher a'
        ));

        let hasMatchingHashNav = false;
        if (!is404Route && currentHash) {
            hasMatchingHashNav = allNavLinks.some(link => {
                if (link.closest('.challenge-switcher')) return false;
                const parsed = parseNavLinkHref(link.getAttribute('href'), currentSlug);
                return Boolean(parsed && parsed.hash && parsed.slug === effectiveNavSlug && parsed.hash === currentHash);
            });
        }

        allNavLinks.forEach(link => {
            const parsed = parseNavLinkHref(link.getAttribute('href'), currentSlug);
            if (!parsed || is404Route) {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
                return;
            }

            let isMatch = false;
            if (link.closest('.challenge-switcher')) {
                isMatch = !parsed.hash && parsed.slug === currentSlug;
            } else if (parsed.hash) {
                isMatch = parsed.slug === effectiveNavSlug && Boolean(currentHash) && parsed.hash === currentHash;
            } else if (parsed.slug === 'index') {
                isMatch = effectiveNavSlug === 'index' && !hasMatchingHashNav;
            } else {
                isMatch = (parsed.slug === effectiveNavSlug || parsed.slug === currentSlug) && !hasMatchingHashNav;
            }

            if (isMatch) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            } else {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
            }
        });

        document.querySelectorAll('.desktop-menu .dropdown, .nav-menu .dropdown, .nav-links .dropdown, .mobile-drawer .dropdown').forEach(dropdown => {
            const trigger = dropdown.querySelector(':scope > a, :scope > .dropdown-toggle');
            const activeChild = dropdown.querySelector('.dropdown-content a.active, .dropdown-content a[aria-current="page"]');
            if (trigger) {
                trigger.classList.toggle('active-parent', Boolean(!is404Route && activeChild && !trigger.classList.contains('active')));
            }
        });

        document.querySelectorAll('.brand-logo-link').forEach(brandLink => {
            const parsed = parseNavLinkHref(brandLink.getAttribute('href'), currentSlug);
            const isHomeMatch = Boolean(!is404Route && parsed && !parsed.hash && parsed.slug === 'index' && effectiveNavSlug === 'index' && !hasMatchingHashNav);
            if (isHomeMatch) {
                brandLink.classList.add('active');
                brandLink.setAttribute('aria-current', 'page');
            } else {
                brandLink.classList.remove('active');
                brandLink.removeAttribute('aria-current');
            }
        });
    };

    document.querySelectorAll('.desktop-menu a, .nav-menu a, .nav-links a, .mobile-drawer a, .brand-logo-link').forEach(link => {
        link.addEventListener('click', (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const currentSlug = resolveCurrentPageSlug(window.location.pathname || '', false);
            if (currentSlug === '404') return;
            const parsed = parseNavLinkHref(link.getAttribute('href'), currentSlug);
            if (!parsed || parsed.slug !== currentSlug) return;

            if (parsed.hash) {
                let targetEl = null;
                try { targetEl = document.querySelector(parsed.hash); } catch (_) { }
                if (targetEl) {
                    e.preventDefault();
                    if (window.history && typeof window.history.pushState === 'function') {
                        window.history.pushState(null, '', parsed.hash);
                    } else {
                        window.location.hash = parsed.hash;
                    }
                    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    updateActiveNavLinks();
                }
            } else if (window.location.hash) {
                e.preventDefault();
                if (window.history && typeof window.history.pushState === 'function') {
                    window.history.pushState(null, '', (window.location.pathname || '/') + (window.location.search || ''));
                } else {
                    window.location.hash = '';
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
                updateActiveNavLinks();
            }
        });
    });

    updateActiveNavLinks();
    window.updateActiveNavLinks = updateActiveNavLinks;
    window.addEventListener('hashchange', () => updateActiveNavLinks());
    window.addEventListener('popstate', () => updateActiveNavLinks());

    // Homepage YouTube Videos (Sizzle Autoplay Muted + Steve Overview + Mobile-Safe Restart/Unmute Controls)
    const ytEntries = [
        { iframeId: 'sizzle-youtube-iframe', cardId: 'sizzle-player-card', btnId: 'sizzle-restart-unmute-btn', videoId: 'HlYRZZ1zpx0', autoplayMuted: true },
        { iframeId: 'overview-youtube-iframe', cardId: 'video-player-card', btnId: 'video-restart-unmute-btn', videoId: 'LfzsKMef61A', autoplayMuted: false }
    ].map(cfg => ({
        ...cfg,
        iframe: document.getElementById(cfg.iframeId),
        card: document.getElementById(cfg.cardId),
        btn: document.getElementById(cfg.btnId),
        btnLabel: document.querySelector(`#${cfg.btnId} span`),
        player: null,
        ready: false,
        wantUnmuted: false,
        pendingRestartUnmute: false,
        userInteracted: false,
        feedbackTimer: null
    })).filter(entry => entry.iframe);

    if (ytEntries.length > 0) {
        window.__thriveYtEntries = ytEntries;
        const sendYtCommand = (entry, func, args = []) => {
            if (!entry || !entry.iframe || !entry.iframe.contentWindow) return false;
            try {
                entry.iframe.contentWindow.postMessage(JSON.stringify({
                    event: 'command',
                    func,
                    args
                }), '*');
                return true;
            } catch (_) {
                return false;
            }
        };

        const registerYtListening = (entry) => {
            if (!entry || !entry.iframe || !entry.iframe.contentWindow) return;
            try {
                entry.iframe.contentWindow.postMessage(JSON.stringify({
                    event: 'listening',
                    id: entry.iframeId,
                    channel: 'widget'
                }), '*');
            } catch (_) { }
        };

        const pauseOtherYouTubePlayers = (activeEntry) => {
            ytEntries.forEach(other => {
                if (other === activeEntry) return;
                other.wantUnmuted = false;
                other.pendingRestartUnmute = false;
                if (other.btn) other.btn.classList.remove('is-playing-sound');
                if (other.btnLabel) other.btnLabel.textContent = 'Click to Restart and Unmute';
                if (other.player && other.ready && typeof other.player.pauseVideo === 'function') {
                    try { other.player.pauseVideo(); } catch (_) { }
                } else {
                    sendYtCommand(other, 'pauseVideo');
                }
            });
        };

        const runRestartAndUnmute = (entry) => {
            entry.wantUnmuted = true;
            entry.userInteracted = true;

            if (entry.player && entry.ready && typeof entry.player.playVideo === 'function') {
                try {
                    const st = typeof entry.player.getPlayerState === 'function' ? entry.player.getPlayerState() : null;
                    if (typeof entry.player.unMute === 'function') entry.player.unMute();
                    if (typeof entry.player.setVolume === 'function') entry.player.setVolume(100);
                    if (st === 1 || st === 2 || st === 0) {
                        if (typeof entry.player.seekTo === 'function') entry.player.seekTo(0, true);
                    }
                    entry.player.playVideo();
                } catch (_) { }
            } else {
                // Fallback when user taps on mobile 5G before YT.Player finishes onReady:
                // dispatch postMessage commands synchronously inside the user tap gesture without clobbering YT.Player's listener id.
                entry.pendingRestartUnmute = true;
                const posted = sendYtCommand(entry, 'unMute') &&
                    sendYtCommand(entry, 'setVolume', [100]) &&
                    sendYtCommand(entry, 'seekTo', [0, true]) &&
                    sendYtCommand(entry, 'playVideo');

                if (!posted) {
                    entry.iframe.src = `https://www.youtube.com/embed/${entry.videoId}?autoplay=1&mute=0&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&_r=${Date.now()}`;
                    return;
                }
            }

            // Re-affirm unMute + volume shortly after stream transition from UNSTARTED/CUED -> PLAYING on mobile
            [280, 750].forEach(delayMs => {
                setTimeout(() => {
                    if (!entry.wantUnmuted) return;
                    if (entry.player && entry.ready) {
                        try {
                            if (typeof entry.player.unMute === 'function') entry.player.unMute();
                            if (typeof entry.player.setVolume === 'function') entry.player.setVolume(100);
                            const st = typeof entry.player.getPlayerState === 'function' ? entry.player.getPlayerState() : null;
                            if (st !== 1 && st !== 3) {
                                entry.player.playVideo();
                            }
                        } catch (_) { }
                    } else {
                        sendYtCommand(entry, 'unMute');
                        sendYtCommand(entry, 'setVolume', [100]);
                        sendYtCommand(entry, 'playVideo');
                    }
                }, delayMs);
            });
        };

        const ensureMutedAutoplay = (entry) => {
            if (!entry || !entry.autoplayMuted || entry.userInteracted || entry.wantUnmuted) return;
            const anyOtherPlayingSound = ytEntries.some(other => other !== entry && other.wantUnmuted);
            if (anyOtherPlayingSound) return;
            if (entry.player && entry.ready && typeof entry.player.playVideo === 'function') {
                try {
                    if (typeof entry.player.mute === 'function') entry.player.mute();
                    entry.player.playVideo();
                    return;
                } catch (_) { }
            }
            sendYtCommand(entry, 'mute');
            sendYtCommand(entry, 'playVideo');
        };

        ytEntries.forEach(entry => {
            entry.iframe.addEventListener('load', () => {
                if (entry.pendingRestartUnmute) {
                    entry.pendingRestartUnmute = false;
                    runRestartAndUnmute(entry);
                } else if (entry.autoplayMuted && !entry.userInteracted) {
                    ensureMutedAutoplay(entry);
                }
            });
        });

        const initYouTubePlayers = () => {
            if (!window.YT || typeof window.YT.Player !== 'function') return;
            ytEntries.forEach(entry => {
                if (entry.player) return;
                entry.player = new window.YT.Player(entry.iframeId, {
                    events: {
                        onReady: (event) => {
                            entry.ready = true;
                            if (entry.pendingRestartUnmute) {
                                entry.pendingRestartUnmute = false;
                                try {
                                    event.target.unMute();
                                    if (typeof event.target.setVolume === 'function') event.target.setVolume(100);
                                    event.target.seekTo(0, true);
                                    event.target.playVideo();
                                } catch (_) { }
                            } else if (entry.autoplayMuted && !entry.userInteracted) {
                                ensureMutedAutoplay(entry);
                            }
                        },
                        onStateChange: (event) => {
                            if (window.YT && window.YT.PlayerState && event.data === window.YT.PlayerState.PLAYING) {
                                if (entry.wantUnmuted) {
                                    try {
                                        event.target.unMute();
                                        if (typeof event.target.setVolume === 'function') event.target.setVolume(100);
                                    } catch (_) { }
                                    pauseOtherYouTubePlayers(entry);
                                } else {
                                    try {
                                        if (typeof event.target.isMuted === 'function' && !event.target.isMuted()) {
                                            pauseOtherYouTubePlayers(entry);
                                        }
                                    } catch (_) { }
                                }
                            }
                        }
                    }
                });
            });
        };

        if (window.YT && typeof window.YT.Player === 'function') {
            initYouTubePlayers();
        } else {
            const prevReady = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = function () {
                if (typeof prevReady === 'function') prevReady();
                initYouTubePlayers();
            };
            if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
                const tag = document.createElement('script');
                tag.src = 'https://www.youtube.com/iframe_api';
                tag.async = true;
                document.head.appendChild(tag);
            }
        }

        // Mobile browsers often pause offscreen autoplay iframes until scrolled into view
        if ('IntersectionObserver' in window) {
            const autoplayObserver = new IntersectionObserver((entries) => {
                entries.forEach(ioEntry => {
                    if (!ioEntry.isIntersecting) return;
                    const match = ytEntries.find(e => (e.card || e.iframe) === ioEntry.target);
                    if (match && match.autoplayMuted) {
                        ensureMutedAutoplay(match);
                    }
                });
            }, { threshold: 0.2 });

            ytEntries.forEach(entry => {
                if (entry.autoplayMuted && (entry.card || entry.iframe)) {
                    autoplayObserver.observe(entry.card || entry.iframe);
                }
            });
        }

        ytEntries.forEach(entry => {
            if (!entry.btn) return;
            entry.btn.addEventListener('click', () => {
                fireThriveHaptic(15);
                pauseOtherYouTubePlayers(entry);
                runRestartAndUnmute(entry);

                entry.btn.classList.add('is-playing-sound');
                if (entry.btnLabel) {
                    entry.btnLabel.textContent = 'Playing from Start (Sound On)';
                    if (entry.feedbackTimer) clearTimeout(entry.feedbackTimer);
                    entry.feedbackTimer = setTimeout(() => {
                        entry.btnLabel.textContent = 'Click to Restart and Unmute';
                    }, 2400);
                }
            });
        });
    }

    // GoFundMe Share / Copy Link Button
    const copyGfmBtn = document.getElementById('copy-gofundme-link-btn');
    const copyGfmLabel = document.getElementById('copy-gofundme-label');
    if (copyGfmBtn && copyGfmLabel) {
        let copyResetTimer = null;
        copyGfmBtn.addEventListener('click', () => {
            const urlToCopy = copyGfmBtn.getAttribute('data-copy-url') || 'https://gofund.me/91bfe6d29';
            fireThriveHaptic(12);
            let copied = false;
            try {
                const tmp = document.createElement('textarea');
                tmp.value = urlToCopy;
                tmp.setAttribute('readonly', '');
                tmp.style.position = 'fixed';
                tmp.style.opacity = '0';
                document.body.appendChild(tmp);
                tmp.select();
                copied = Boolean(document.execCommand('copy'));
                document.body.removeChild(tmp);
            } catch (_) { }
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(urlToCopy).catch(() => { });
                copied = true;
            }
            copyGfmLabel.textContent = copied ? 'Link Copied!' : urlToCopy;
            if (copyResetTimer) clearTimeout(copyResetTimer);
            copyResetTimer = setTimeout(() => {
                copyGfmLabel.textContent = 'Copy Link';
            }, 2200);
        });
    }

    const cancelPageSpeech = () => {
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch (_) { }
        }
    };
    window.addEventListener('pagehide', cancelPageSpeech);
    window.addEventListener('beforeunload', cancelPageSpeech);
    window.addEventListener('pageshow', (e) => { if (e && e.persisted) cancelPageSpeech(); });

    // Offer Cards: Touch & Keyboard Flip Support without desktop hover lock
    const offerCards = document.querySelectorAll('.offer-card');
    const canHover = window.matchMedia('(hover: hover)');
    offerCards.forEach(card => {
        card.addEventListener('click', () => {
            if (!canHover.matches) {
                card.classList.toggle('flipped');
            }
        });
        card.addEventListener('mouseleave', () => {
            card.classList.remove('flipped');
        });
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                card.classList.toggle('flipped');
            }
        });
    });

    // Copy Scenario Buttons (Rebuilding Life & Employment Challenges)
    const copyButtons = document.querySelectorAll('.copy-scenario-btn');
    const copyTextToClipboard = async (text) => {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (_) {
                // Fall through to execCommand fallback
            }
        }
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-9999px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        if (typeof textarea.setSelectionRange === 'function') {
            textarea.setSelectionRange(0, textarea.value.length);
        }
        let success = false;
        try {
            success = Boolean(document.execCommand && document.execCommand('copy'));
        } catch (_) {
            success = false;
        }
        document.body.removeChild(textarea);
        return success;
    };

    const selectElementText = (el) => {
        if (!el || typeof window.getSelection !== 'function' || typeof document.createRange !== 'function') {
            return;
        }
        try {
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(el);
            selection.removeAllRanges();
            selection.addRange(range);
        } catch (_) {
            // Ignore selection errors in restricted environments
        }
    };

    copyButtons.forEach(btn => {
        btn.addEventListener('click', async () => {
            const card = btn.closest('.scenario-card');
            const promptBox = card ? card.querySelector('.scenario-prompt-box') : null;
            let textToCopy = btn.getAttribute('data-scenario-text') || '';
            if (!textToCopy && promptBox) {
                const paragraphs = Array.from(promptBox.querySelectorAll('p'))
                    .map(p => p.textContent.trim())
                    .filter(Boolean);
                textToCopy = paragraphs.join('\n\n');
            }
            if (!textToCopy) return;

            fireThriveHaptic(15);
            const copied = await copyTextToClipboard(textToCopy);

            const labelEl = btn.querySelector('.copy-btn-label');
            const copyIcon = btn.querySelector('.icon-copy');
            const checkIcon = btn.querySelector('.icon-check');

            btn.classList.remove('is-copied', 'is-copy-fallback');

            if (copied) {
                btn.classList.add('is-copied');
                if (labelEl) {
                    labelEl.textContent = 'Copied!';
                } else {
                    btn.textContent = 'Copied!';
                }
                if (copyIcon) copyIcon.style.display = 'none';
                if (checkIcon) checkIcon.style.display = 'inline-block';
            } else {
                selectElementText(promptBox);
                btn.classList.add('is-copy-fallback');
                if (labelEl) {
                    labelEl.textContent = 'Press Ctrl+C to Copy';
                } else {
                    btn.textContent = 'Press Ctrl+C to Copy';
                }
                if (copyIcon) copyIcon.style.display = 'inline-block';
                if (checkIcon) checkIcon.style.display = 'none';
            }

            if (btn._copyTimeout) {
                clearTimeout(btn._copyTimeout);
            }
            btn._copyTimeout = setTimeout(() => {
                btn.classList.remove('is-copied', 'is-copy-fallback');
                if (labelEl) {
                    labelEl.textContent = 'Copy Scenario';
                } else {
                    btn.textContent = 'Copy Scenario';
                }
                if (copyIcon) copyIcon.style.display = 'inline-block';
                if (checkIcon) checkIcon.style.display = 'none';
            }, 2200);
        });
    });

    // =========================================================================
    // CLASSES & COHORT CALENDAR ENGINE (December 2026 Cohort)
    // =========================================================================
    const COHORT_SESSIONS = [
        {
            week: 1,
            title: "Session 01: Sensing the Landscape (CYNEFIN & Friction Diagnostic)",
            description: "Live kickoff on CYNEFIN sense-making, the 167-hour bottleneck, Observer Stance, and Flow Survey triage.",
            dtstartUtc: "20261208T010000Z", // Mon Dec 7 6:00 PM MT = Tue Dec 8 01:00 UTC
            dtendUtc: "20261208T030000Z",
            dateDisplay: "Monday, December 7, 2026",
            timeDisplayMt: "6:00 PM – 8:00 PM MT",
            timeDisplayEt: "8:00 PM – 10:00 PM ET",
            epochStart: Date.UTC(2026, 11, 8, 1, 0, 0)
        },
        {
            week: 2,
            title: "Session 02: Activating Your Core (Strengths Intake & THRiVE Report)",
            description: "Live workshop on voice-dictated 6-pillar THRiVE Report intake across Traits, Hobbies, Relationships, Interests, Values, and Experiences.",
            dtstartUtc: "20261211T010000Z", // Thu Dec 10 6:00 PM MT
            dtendUtc: "20261211T030000Z",
            dateDisplay: "Thursday, December 10, 2026",
            timeDisplayMt: "6:00 PM – 8:00 PM MT",
            timeDisplayEt: "8:00 PM – 10:00 PM ET",
            epochStart: Date.UTC(2026, 11, 11, 1, 0, 0)
        },
        {
            week: 3,
            title: "Session 03: Partnering with Intelligence (21 Daily Strides & G.A.P.S.)",
            description: "Turning strengths-based intake into 21 daily strides using Personos AI custom lenses and between-session Action Boards.",
            dtstartUtc: "20261215T010000Z", // Mon Dec 14 6:00 PM MT
            dtendUtc: "20261215T030000Z",
            dateDisplay: "Monday, December 14, 2026",
            timeDisplayMt: "6:00 PM – 8:00 PM MT",
            timeDisplayEt: "8:00 PM – 10:00 PM ET",
            epochStart: Date.UTC(2026, 11, 15, 1, 0, 0)
        },
        {
            week: 4,
            title: "Session 04: Architecture of Momentum (Automated DAP Notes & HoPE Index)",
            description: "Cohort graduation: automated clinical DAP notes without losing the human touch, HoPE Index benchmarking, and $9/mo client seat rollout.",
            dtstartUtc: "20261218T010000Z", // Thu Dec 17 6:00 PM MT
            dtendUtc: "20261218T030000Z",
            dateDisplay: "Thursday, December 17, 2026",
            timeDisplayMt: "6:00 PM – 8:00 PM MT",
            timeDisplayEt: "8:00 PM – 10:00 PM ET",
            epochStart: Date.UTC(2026, 11, 18, 1, 0, 0)
        }
    ];

    function getNextLunchAndLearnOccurrence(nowDate = new Date()) {
        try {
            const partsFmt = new Intl.DateTimeFormat('en-US', {
                timeZone: 'America/Denver',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                weekday: 'short',
                hour12: false
            });
            const toPartsMap = (d) => {
                const map = {};
                partsFmt.formatToParts(d).forEach(p => { if (p.type !== 'literal') map[p.type] = p.value; });
                return map;
            };
            const nowParts = toPartsMap(nowDate);
            const nowHour = Number(nowParts.hour || 0) % 24;
            const baseNoonUtc = Date.UTC(Number(nowParts.year), Number(nowParts.month) - 1, Number(nowParts.day), 12, 0, 0);

            for (let offset = 0; offset <= 7; offset++) {
                const probe = new Date(baseNoonUtc + offset * 86400000);
                const p = toPartsMap(probe);
                if (p.weekday !== 'Tue' && p.weekday !== 'Thu') continue;
                if (offset === 0 && nowHour >= 13) continue;

                // Determine exact America/Denver UTC offset on that date (MST -07:00 or MDT -06:00)
                const tzProbeNoon = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), 19, 0, 0);
                const denverAt19Z = toPartsMap(new Date(tzProbeNoon));
                const denverHourAt19Z = Number(denverAt19Z.hour || 12) % 24;
                const startUtcHour = 19 - (denverHourAt19Z - 12);
                const startDate = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), startUtcHour, 0, 0));
                const endDate = new Date(startDate.getTime() + 3600000);
                const fmtUtcCompact = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
                const nextDateLabel = new Intl.DateTimeFormat('en-US', {
                    timeZone: 'America/Denver',
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric'
                }).format(startDate);
                const nextDateShort = new Intl.DateTimeFormat('en-US', {
                    timeZone: 'America/Denver',
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric'
                }).format(startDate);
                return {
                    nextDateLabel,
                    nextDateShort,
                    dtstartUtc: fmtUtcCompact(startDate),
                    dtendUtc: fmtUtcCompact(endDate)
                };
            }
        } catch (_) { }
        return {
            nextDateLabel: 'Tuesday, December 8, 2026',
            nextDateShort: 'Tue, Dec 8',
            dtstartUtc: '20261208T190000Z',
            dtendUtc: '20261208T200000Z'
        };
    }

    const NEXT_LUNCH_AND_LEARN = getNextLunchAndLearnOccurrence();

    const LUNCH_AND_LEARN_MEET = {
        title: '5 to THRiVE Lunch & Learn',
        dateTimeLabel: `Tuesdays & Thursdays · 12:00 – 1:00 PM MT (Next: ${NEXT_LUNCH_AND_LEARN.nextDateLabel})`,
        timeZone: 'America/Denver',
        meetUrl: 'https://meet.google.com/sak-qbxc-ogf',
        dialNumber: '(US) +1 276-582-1175',
        dialPin: '561 675 341#',
        moreNumbersUrl: 'https://tel.meet/sak-qbxc-ogf?pin=1876783388003',
        gcalUrl: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=5+to+THRiVE+Lunch+%26+Learn&dates=${NEXT_LUNCH_AND_LEARN.dtstartUtc}/${NEXT_LUNCH_AND_LEARN.dtendUtc}&ctz=America/Denver&recur=RRULE:FREQ=WEEKLY;BYDAY=TU,TH&details=Google+Meet+joining+info%0AVideo+call+link%3A+https%3A%2F%2Fmeet.google.com%2Fsak-qbxc-ogf%0AOr+dial%3A+(US)+%2B1+276-582-1175+PIN%3A+561+675+341%23%0AMore+phone+numbers%3A+https%3A%2F%2Ftel.meet%2Fsak-qbxc-ogf%3Fpin%3D1876783388003&location=https%3A%2F%2Fmeet.google.com%2Fsak-qbxc-ogf`,
        copyText: [
            '5 to THRiVE Lunch & Learn',
            'Time zone: America/Denver',
            'Google Meet joining info',
            'Video call link: https://meet.google.com/sak-qbxc-ogf',
            'Or dial: (US) +1 276-582-1175 PIN: 561 675 341#',
            'More phone numbers: https://tel.meet/sak-qbxc-ogf?pin=1876783388003'
        ].join('\n')
    };

    function bindMeetCopyButtons(rootEl) {
        if (!rootEl) return;
        rootEl.querySelectorAll('.js-copy-meet-details').forEach((btn) => {
            if (btn._hasCopyListener) return;
            btn._hasCopyListener = true;
            btn.addEventListener('click', async () => {
                const ok = await copyTextToClipboard(LUNCH_AND_LEARN_MEET.copyText);
                const origLabel = btn.getAttribute('data-orig-label') || '📋 Copy Class Details';
                btn.setAttribute('data-orig-label', origLabel);
                if (!ok) {
                    const detailsEl = rootEl.querySelector('.js-meet-copy-block');
                    if (detailsEl) selectElementText(detailsEl);
                }
                btn.textContent = ok ? '✓ Copied!' : 'Selected — Press Ctrl/Cmd+C';
                fireThriveHaptic(15);
                setTimeout(() => { btn.textContent = origLabel; }, 2200);
            });
        });
    }

    function renderLunchLearnJoinCardHtml() {
        return `
            <div style="margin-top:0.85rem;padding:1rem 1.1rem;border-radius:14px;border:2px solid #2D2A26;background:#FFFDF8;text-align:left;line-height:1.5;box-shadow:3px 3px 0 #2D2A26;">
                <div style="font-weight:800;font-size:1rem;color:#1F1B16;margin-bottom:0.2rem;">${LUNCH_AND_LEARN_MEET.title}</div>
                <div style="font-size:0.85rem;color:#4B443D;margin-bottom:0.65rem;">
                    <strong>When:</strong> ${LUNCH_AND_LEARN_MEET.dateTimeLabel}<br>
                    <strong>Time zone:</strong> ${LUNCH_AND_LEARN_MEET.timeZone}
                </div>
                <div style="margin-bottom:0.75rem;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                    <a href="${LUNCH_AND_LEARN_MEET.meetUrl}" target="_blank" rel="noopener noreferrer"
                       style="display:inline-flex;align-items:center;gap:6px;padding:0.55rem 0.95rem;border-radius:999px;background:#2E6B4E;color:#FFFDF8;font-weight:800;font-size:0.86rem;text-decoration:none;border:2px solid #2D2A26;">
                        &#128249; Join Google Meet &rarr;
                    </a>
                    <button type="button" class="js-copy-meet-details" id="ll-copy-details-btn"
                       style="display:inline-flex;align-items:center;gap:5px;padding:0.5rem 0.9rem;border-radius:999px;background:#F7EBD5;color:#1F1B16;font-weight:700;font-size:0.82rem;border:1.5px solid #2D2A26;cursor:pointer;">
                        &#128203; Copy Class Details
                    </button>
                </div>
                <div class="js-meet-copy-block" style="font-size:0.83rem;color:#2D2A26;word-break:break-word;background:#FAF4E6;padding:0.75rem 0.85rem;border-radius:10px;border:1px solid rgba(31,27,22,0.18);">
                    <div style="font-weight:700;margin-bottom:4px;">Google Meet joining info</div>
                    <div><strong>Video call link:</strong> <a href="${LUNCH_AND_LEARN_MEET.meetUrl}" target="_blank" rel="noopener noreferrer" style="color:#2B5B84;text-decoration:underline;font-weight:600;">${LUNCH_AND_LEARN_MEET.meetUrl}</a></div>
                    <div><strong>Or dial:</strong> <a href="tel:+15673311188" style="color:#2B5B84;text-decoration:underline;font-weight:600;">${LUNCH_AND_LEARN_MEET.dialNumber}</a> <strong>PIN:</strong> ${LUNCH_AND_LEARN_MEET.dialPin}</div>
                    <div><strong>More phone numbers:</strong> <a href="${LUNCH_AND_LEARN_MEET.moreNumbersUrl}" target="_blank" rel="noopener noreferrer" style="color:#2B5B84;text-decoration:underline;font-weight:600;">${LUNCH_AND_LEARN_MEET.moreNumbersUrl}</a></div>
                </div>
            </div>
        `;
    }

    function generateIcsContent(sessions) {
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//THRiVE Coaching//Class Schedule//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH'
        ];
        (sessions || []).forEach(s => {
            lines.push('BEGIN:VEVENT');
            lines.push(`UID:thrive-cohort-dec2026-w${s.week}@thrivecoaching.ai`);
            lines.push('DTSTAMP:20261202T000000Z');
            lines.push(`DTSTART:${s.dtstartUtc}`);
            lines.push(`DTEND:${s.dtendUtc}`);
            if (s.rrule) lines.push(`RRULE:${s.rrule}`);
            lines.push(`SUMMARY:${s.title}`);
            lines.push(`DESCRIPTION:${s.description}`);
            lines.push(`LOCATION:${s.location || 'THRiVE Coaching Live Classroom (Zoom)'}`);
            if (s.url) lines.push(`URL:${s.url}`);
            lines.push('STATUS:CONFIRMED');
            lines.push('END:VEVENT');
        });
        lines.push('END:VCALENDAR');
        return lines.join('\r\n');
    }

    function triggerIcsDownload(filename, icsContent) {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function downloadAllIcs() {
        const ics = generateIcsContent(COHORT_SESSIONS);
        triggerIcsDownload('thrive-coaching-december-2026-pilot.ics', ics);
        fireThriveHaptic(20);
    }

    const isValidEmailAddress = (email) => /^\S+@\S+\.\S+$/.test(String(email || '').trim());

    const initClassesPage = () => {
        const container = document.getElementById('sessions-container');
        const tzSelect = document.getElementById('tz-select');
        const downloadAllBtn = document.getElementById('btn-download-all-ics');
        const form = document.getElementById('program-inquiry-form');

        if (downloadAllBtn && !downloadAllBtn._hasIcsListener) {
            downloadAllBtn._hasIcsListener = true;
            downloadAllBtn.addEventListener('click', downloadAllIcs);
        }

        const updatePractitionerLabTimezones = (tz) => {
            if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
            const labTimeEls = document.querySelectorAll('[data-lab-tz-mode]');
            if (!labTimeEls || !labTimeEls.length) return;

            labTimeEls.forEach(el => {
                const mode = el.getAttribute('data-lab-tz-mode');
                const dateLabel = el.getAttribute('data-date-label') || '';
                if (mode === 'lunch') {
                    // Recurring Tuesdays & Thursdays 12:00 PM - 1:00 PM America/Denver MT
                    let lunchStr = '12:00 – 1:00 PM MT (America/Denver)';
                    if (tz === 'America/Denver') {
                        lunchStr = '12:00 – 1:00 PM MT (America/Denver)';
                    } else if (tz === 'America/New_York') {
                        lunchStr = '2:00 – 3:00 PM ET (60 min)';
                    } else if (tz) {
                        try {
                            const startObj = new Date(NEXT_LUNCH_AND_LEARN.dtstartUtc.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/, '$1-$2-$3T$4:$5:$6Z'));
                            const endObj = new Date(NEXT_LUNCH_AND_LEARN.dtendUtc.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/, '$1-$2-$3T$4:$5:$6Z'));
                            const tzOpt = tz === 'local' ? undefined : tz;
                            const sFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit' }).format(startObj);
                            const eFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(endObj);
                            lunchStr = `${sFmt} – ${eFmt} (60 min)`;
                        } catch (_) { }
                    }
                    el.innerHTML = `&#128197; ${dateLabel} &bull; &#9200; ${lunchStr}`;
                } else if (mode === 'lab') {
                    // Mon & Thu Dec 7-17 6:00 PM - 8:00 PM MST (01:00 - 03:00 UTC next day)
                    let labStr = '6:00 – 8:00 PM MT (120 min)';
                    if (tz === 'America/Denver') {
                        labStr = '6:00 – 8:00 PM MT (120 min)';
                    } else if (tz === 'America/New_York') {
                        labStr = '8:00 – 10:00 PM ET (120 min)';
                    } else if (tz) {
                        try {
                            const startObj = new Date(Date.UTC(2026, 11, 8, 1, 0, 0));
                            const endObj = new Date(Date.UTC(2026, 11, 8, 3, 0, 0));
                            const tzOpt = tz === 'local' ? undefined : tz;
                            const sFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit' }).format(startObj);
                            const eFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(endObj);
                            labStr = `${sFmt} – ${eFmt} (120 min)`;
                        } catch (_) { }
                    }
                    el.innerHTML = `&#128197; ${dateLabel} &bull; &#9200; ${labStr}`;
                }
            });
        };

        const renderSessions = (tz) => {
            updatePractitionerLabTimezones(tz);
            if (!container) return;
            container.innerHTML = COHORT_SESSIONS.map(s => {
                let timeStr = `${s.timeDisplayMt} / ${s.timeDisplayEt} (120 min)`;
                if (tz) {
                    if (tz === 'America/Denver') {
                        timeStr = `${s.timeDisplayMt} (120 min)`;
                    } else if (tz === 'America/New_York') {
                        timeStr = `${s.timeDisplayEt} (120 min)`;
                    } else {
                        try {
                            const startObj = new Date(s.epochStart);
                            const endObj = new Date(s.epochStart + 120 * 60 * 1000);
                            const tzOpt = tz === 'local' ? undefined : tz;
                            const startFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit' }).format(startObj);
                            const endFmt = new Intl.DateTimeFormat('en-US', { timeZone: tzOpt, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(endObj);
                            timeStr = `${startFmt} – ${endFmt} (120 min)`;
                        } catch (_) {
                            timeStr = `${s.timeDisplayMt} / ${s.timeDisplayEt} (120 min)`;
                        }
                    }
                }
                const gCalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(s.title)}&dates=${s.dtstartUtc}/${s.dtendUtc}&details=${encodeURIComponent(s.description + '\nGoogle Meet: ' + LUNCH_AND_LEARN_MEET.meetUrl + '\nDial: ' + LUNCH_AND_LEARN_MEET.dialNumber + ' PIN: ' + LUNCH_AND_LEARN_MEET.dialPin)}&location=${encodeURIComponent(LUNCH_AND_LEARN_MEET.meetUrl)}`;

                return `
                    <div class="session-card">
                        <div class="session-card-header">
                            <span class="session-badge">Session 0${s.week} Live Lab</span>
                            <span class="session-status">Interactive Call</span>
                        </div>
                        <h4>${s.title}</h4>
                        <p class="session-time">&#128197; ${s.dateDisplay} &bull; &#9200; ${timeStr}</p>
                        <p class="session-summary">${s.description}</p>
                        <div class="session-actions">
                            <a href="${gCalUrl}" target="_blank" rel="noopener noreferrer" class="btn-session-sync">&#43; Google Cal</a>
                            <button type="button" class="btn-session-sync btn-session-ics" data-week="${s.week}">&#128229; .ics</button>
                        </div>
                    </div>
                `;
            }).join('');

            // Wire per-session .ics downloads
            container.querySelectorAll('.btn-session-ics').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const w = Number(e.currentTarget.getAttribute('data-week'));
                    const session = COHORT_SESSIONS.find(x => x.week === w);
                    if (session) {
                        const ics = generateIcsContent([session]);
                        triggerIcsDownload(`thrive-coaching-week-${w}.ics`, ics);
                        fireThriveHaptic(15);
                    }
                });
            });
        };

        if (tzSelect && !tzSelect._hasTzListener) {
            tzSelect._hasTzListener = true;
            tzSelect.addEventListener('change', (e) => {
                renderSessions(e.target.value);
            });
        }

        if (container) {
            renderSessions(tzSelect ? tzSelect.value : 'America/Denver');
        }

        // Prospective Client Inquiry Form Submission
        if (form && !form._hasInquiryListener) {
            form._hasInquiryListener = true;
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const submitBtn = document.getElementById('inq-submit-btn');
                const statusEl = document.getElementById('inq-status');
                const fn = (document.getElementById('inq-fn')?.value || '').trim();
                const ln = (document.getElementById('inq-ln')?.value || '').trim();
                const em = (document.getElementById('inq-em')?.value || '').trim();
                const ph = (document.getElementById('inq-ph')?.value || '').trim();
                const type = document.getElementById('inq-type')?.value || 'December 2026 Founding Pilot Cohort';
                const msg = (document.getElementById('inq-msg')?.value || '').trim();

                if (!fn || !ln || !em || !msg || msg.length < 10 || !isValidEmailAddress(em)) {
                    if (statusEl) {
                        statusEl.textContent = 'Please complete all required fields (First Name, Last Name, valid Email, and Message of at least 10 characters).';
                        statusEl.className = 'form-status-msg error';
                        statusEl.style.display = 'block';
                    }
                    return;
                }

                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Sending Inquiry…';
                }

                try {
                    const _shield = window.ThriveBotShield
                        ? await window.ThriveBotShield.prepareSubmission(form)
                        : undefined;
                    const res = await fetch('/api/event', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            type: 'lead',
                            data: {
                                source: 'classes_inquiry_form',
                                inquiry_type: type,
                                message: msg,
                                label: `Program Inquiry: ${type}`,
                                meet_url: LUNCH_AND_LEARN_MEET.meetUrl
                            },
                            lead: {
                                fn,
                                ln,
                                em,
                                ph,
                                org: ''
                            },
                            _shield,
                            ts: new Date().toISOString()
                        })
                    });

                    if (res.ok) {
                        if (statusEl) {
                            statusEl.textContent = '✓ Inquiry sent! A THRiVE coach will review your question and respond within 24 hours.';
                            statusEl.className = 'form-status-msg success';
                            statusEl.style.display = 'block';
                        }
                        const inqMeetBox = document.getElementById('inq-lunch-meet-box');
                        if (inqMeetBox) {
                            inqMeetBox.innerHTML = renderLunchLearnJoinCardHtml();
                            inqMeetBox.style.display = 'block';
                            bindMeetCopyButtons(inqMeetBox);
                        }
                        form.reset();
                        window.ThriveBotShield?.resetForm(form);
                        fireThriveHaptic([20, 50, 20]);
                    } else {
                        const errPayload = await res.json().catch(() => null);
                        throw new Error((errPayload && errPayload.error) || ('Server returned error status ' + res.status));
                    }
                } catch (err) {
                    if (statusEl) {
                        const msgLower = String(err && err.message || '');
                        if (/spam|bot|security|verification|origin|too many requests|review your information/i.test(msgLower)) {
                            statusEl.textContent = msgLower;
                        } else {
                            statusEl.innerHTML = 'Unable to send online right now. Please email us directly at <a href="mailto:team@thrivecoaching.ai">team@thrivecoaching.ai</a> or call <a href="tel:7205882002">(720) 588-2002</a>.';
                        }
                        statusEl.className = 'form-status-msg error';
                        statusEl.style.display = 'block';
                    }
                    window.ThriveBotShield?.resetForm(form);
                } finally {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Send Inquiry →';
                    }
                }
            });
        }
    };

    const LUNCH_AND_LEARN_SESSION = {
        week: 'lunch-learn-tue-thu',
        title: "5 to THRiVE Lunch & Learn",
        description: "Every Tuesday & Thursday · 12:00 – 1:00pm (America/Denver)\\nGoogle Meet joining info\\nVideo call link: https://meet.google.com/sak-qbxc-ogf\\nOr dial: (US) +1 276-582-1175 PIN: 561 675 341#\\nMore phone numbers: https://tel.meet/sak-qbxc-ogf?pin=1876783388003",
        location: LUNCH_AND_LEARN_MEET.meetUrl,
        url: LUNCH_AND_LEARN_MEET.meetUrl,
        dtstartUtc: NEXT_LUNCH_AND_LEARN.dtstartUtc,
        dtendUtc: NEXT_LUNCH_AND_LEARN.dtendUtc,
        rrule: "FREQ=WEEKLY;BYDAY=TU,TH"
    };

    const PRACTITIONER_LAB_SESSIONS = [
        LUNCH_AND_LEARN_SESSION,
        {
            week: 'session0-preflight-sat',
            title: "Session 0 (Saturday): Pre-Flight Onboarding & Drop-In Tech Clinic",
            description: "Intake triage via Gerard's Flow Survey, workstation speech-to-text microphone calibration for dictation, and Saturday drop-in IT clinic.",
            dtstartUtc: "20261205T180000Z",
            dtendUtc: "20261205T193000Z"
        },
        {
            week: 'session0-preflight-sun',
            title: "Session 0 (Sunday): Pre-Flight Onboarding & Drop-In Tech Clinic",
            description: "Intake triage via Gerard's Flow Survey, workstation speech-to-text microphone calibration for dictation, and Sunday drop-in IT clinic.",
            dtstartUtc: "20261206T180000Z",
            dtendUtc: "20261206T193000Z"
        },
        {
            week: 'session1-mon',
            title: "Session 01: The 167-Hour Bottleneck & The Observer Stance (5 to THRiVE Founding Pilot)",
            description: "CYNEFIN sense-making, SOL Theory, RellaFit, and shifting clients from the reactive character to the grounded Observer.\\nGoogle Meet: https://meet.google.com/sak-qbxc-ogf\\nDial: (US) +1 276-582-1175 PIN: 561 675 341#",
            location: LUNCH_AND_LEARN_MEET.meetUrl,
            url: LUNCH_AND_LEARN_MEET.meetUrl,
            dtstartUtc: "20261208T010000Z", // Mon Dec 7 6:00 PM MST = Tue Dec 8 01:00 UTC
            dtendUtc: "20261208T030000Z"
        },
        {
            week: 'session2-thu',
            title: "Session 02: Strengths-Based Intake, THRiVE Report & Safe-Save Protocol",
            description: "Voice-driven assessment across Traits, Hobbies, Relationships, Interests, Values, and Experiences with Enter Safe-Saves.\\nGoogle Meet: https://meet.google.com/sak-qbxc-ogf\\nDial: (US) +1 276-582-1175 PIN: 561 675 341#",
            location: LUNCH_AND_LEARN_MEET.meetUrl,
            url: LUNCH_AND_LEARN_MEET.meetUrl,
            dtstartUtc: "20261211T010000Z", // Thu Dec 10 6:00 PM MST
            dtendUtc: "20261211T030000Z"
        },
        {
            week: 'session3-mon',
            title: "Session 03: 21 Daily Strides, Custom Lenses & Filling the G.A.P.S.",
            description: "Turning strengths-based intake into 21 daily strides, custom lenses, and committed micro-actions on the Action Board.\\nGoogle Meet: https://meet.google.com/sak-qbxc-ogf\\nDial: (US) +1 276-582-1175 PIN: 561 675 341#",
            location: LUNCH_AND_LEARN_MEET.meetUrl,
            url: LUNCH_AND_LEARN_MEET.meetUrl,
            dtstartUtc: "20261215T010000Z", // Mon Dec 14 6:00 PM MST
            dtendUtc: "20261215T030000Z"
        },
        {
            week: 'session4-thu',
            title: "Session 04: Automated DAP Notes, Clinical Hand-Off & $9/Mo Seat Economics",
            description: "Automated clinical DAP notes without losing the human touch, $9/month client seat caseload deployment, and Founding Pilot Lab certification.\\nGoogle Meet: https://meet.google.com/sak-qbxc-ogf\\nDial: (US) +1 276-582-1175 PIN: 561 675 341#",
            location: LUNCH_AND_LEARN_MEET.meetUrl,
            url: LUNCH_AND_LEARN_MEET.meetUrl,
            dtstartUtc: "20261218T010000Z", // Thu Dec 17 6:00 PM MST
            dtendUtc: "20261218T030000Z"
        }
    ];

    function downloadPractitionerLabIcs() {
        const ics = generateIcsContent(PRACTITIONER_LAB_SESSIONS);
        triggerIcsDownload('5-to-thrive-founding-pilot-2026.ics', ics);
        fireThriveHaptic(20);
    }

    function downloadLunchAndLearnIcs() {
        const ics = generateIcsContent([LUNCH_AND_LEARN_SESSION]);
        triggerIcsDownload('thrive-lunch-and-learn-tue-thu.ics', ics);
        fireThriveHaptic(15);
    }

    const initLunchAndLearnForm = () => {
        const llForm = document.getElementById('lunch-learn-form');
        const llIcsBtn = document.getElementById('ll-ics-btn');
        const llNextLabel = document.getElementById('ll-next-session-label');
        const llGcalLink = document.getElementById('ll-gcal-link');
        const llCalTitle = document.getElementById('ll-cal-schedule-label');

        if (llNextLabel) {
            llNextLabel.textContent = `12:00 – 1:00 PM MT (America/Denver) • Next Live Session: ${NEXT_LUNCH_AND_LEARN.nextDateLabel}`;
        }
        if (llGcalLink) {
            llGcalLink.href = LUNCH_AND_LEARN_MEET.gcalUrl;
        }
        if (llCalTitle) {
            llCalTitle.textContent = `📅 Add Tue & Thu Lunch & Learn (Next: ${NEXT_LUNCH_AND_LEARN.nextDateShort}, 12:00 – 1:00 PM MT) to Your Calendar:`;
        }

        if (llIcsBtn && !llIcsBtn._hasLlIcsListener) {
            llIcsBtn._hasLlIcsListener = true;
            llIcsBtn.addEventListener('click', downloadLunchAndLearnIcs);
        }

        if (llForm && !llForm._hasLlSubmitListener) {
            llForm._hasLlSubmitListener = true;
            llForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fn = (document.getElementById('ll-first-name')?.value || '').trim();
                const ln = (document.getElementById('ll-last-name')?.value || '').trim();
                const em = (document.getElementById('ll-email')?.value || '').trim();
                const ph = (document.getElementById('ll-phone')?.value || '').trim();
                const phDigits = ph.replace(/\D/g, '');
                const statusEl = document.getElementById('ll-status');
                const calActionsEl = document.getElementById('ll-calendar-actions');
                const submitBtn = document.getElementById('ll-submit-btn');

                if (!fn || !ln || !em || !isValidEmailAddress(em) || phDigits.length < 7) {
                    if (statusEl) {
                        statusEl.textContent = 'Please enter your First Name, Last Name, a valid Email Address, and your Phone Number.';
                        statusEl.className = 'form-status-msg error';
                        statusEl.style.display = 'block';
                    }
                    return;
                }

                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Reserving Seat & Generating Invite…';
                }

                try {
                    const _shield = window.ThriveBotShield
                        ? await window.ThriveBotShield.prepareSubmission(llForm)
                        : undefined;
                    const res = await fetch('/api/event', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            type: 'lead',
                            data: {
                                source: 'lunch_and_learn_tue_thu',
                                meet_url: LUNCH_AND_LEARN_MEET.meetUrl,
                                label: `5 to THRiVE Lunch & Learn (Next: ${NEXT_LUNCH_AND_LEARN.nextDateShort}) — ${fn} ${ln}`,
                                message: `Lunch & Learn Signup | ${fn} ${ln} | ${em} | ${ph}`
                            },
                            lead: {
                                fn,
                                ln,
                                em,
                                ph,
                                org: 'Lunch & Learn Attendee'
                            },
                            _shield,
                            ts: new Date().toISOString()
                        }),
                        keepalive: true
                    }).catch(() => null);

                    if (res && [400, 403, 429].includes(res.status)) {
                        const errJson = await res.json().catch(() => null);
                        if (statusEl) {
                            statusEl.textContent = (errJson && errJson.error) || 'Submission blocked by security verification. Please try again.';
                            statusEl.className = 'form-status-msg error';
                            statusEl.style.display = 'block';
                        }
                        window.ThriveBotShield?.resetForm(llForm);
                        return;
                    }

                    try {
                        localStorage.setItem('solThriveLead', JSON.stringify({
                            fn, ln, em, ph, org: 'Lunch & Learn Attendee',
                            first: fn, last: ln, email: em, phone: ph, organization: 'Lunch & Learn Attendee'
                        }));
                    } catch (_) { }

                    if (statusEl) {
                        statusEl.textContent = `✓ Seat reserved for ${fn} ${ln}! Your class joining details are ready to copy below and your calendar invite (.ics) has been downloaded.`;
                        statusEl.className = 'form-status-msg success';
                        statusEl.style.display = 'block';
                    }
                    const llMeetBox = document.getElementById('ll-meet-join-box');
                    if (llMeetBox) {
                        llMeetBox.innerHTML = renderLunchLearnJoinCardHtml();
                        bindMeetCopyButtons(llMeetBox);
                    }
                    if (calActionsEl) {
                        calActionsEl.style.display = 'block';
                    }
                    window.ThriveBotShield?.resetForm(llForm);
                    downloadLunchAndLearnIcs();
                } catch (shieldErr) {
                    if (statusEl) {
                        statusEl.textContent = (shieldErr && shieldErr.message) || 'Please complete verification and try again.';
                        statusEl.className = 'form-status-msg error';
                        statusEl.style.display = 'block';
                    }
                } finally {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Seat Reserved ✓ Download Invite Again';
                    }
                }
            });
        }
    };

    const labDownloadBtn = document.getElementById('btn-download-practitioner-lab-ics');
    if (labDownloadBtn && !labDownloadBtn._hasLabIcsListener) {
        labDownloadBtn._hasLabIcsListener = true;
        labDownloadBtn.addEventListener('click', downloadPractitionerLabIcs);
    }

    if (typeof window !== 'undefined') {
        window.COHORT_SESSIONS = COHORT_SESSIONS;
        window.PRACTITIONER_LAB_SESSIONS = PRACTITIONER_LAB_SESSIONS;
        window.LUNCH_AND_LEARN_SESSION = LUNCH_AND_LEARN_SESSION;
        window.generateIcsContent = generateIcsContent;
        window.downloadAllIcs = downloadAllIcs;
        window.downloadPractitionerLabIcs = downloadPractitionerLabIcs;
        window.downloadLunchAndLearnIcs = downloadLunchAndLearnIcs;
        window.initClassesPage = initClassesPage;
        window.initLunchAndLearnForm = initLunchAndLearnForm;
    }

    if (document.getElementById('sessions-container') || document.getElementById('tz-select') || document.getElementById('program-inquiry-form')) {
        initClassesPage();
    }

    if (document.getElementById('lunch-learn-form')) {
        initLunchAndLearnForm();
    }

    const syncSuccessLunchMeet = () => {
        const successWhen = document.querySelector('#success-lunch-meet .lunch-meet-when');
        const successGcal = document.getElementById('success-gcal-btn');
        if (successWhen) {
            successWhen.textContent = `📅 Tuesdays & Thursdays · 12:00 – 1:00 PM MT (Next: ${NEXT_LUNCH_AND_LEARN.nextDateShort})`;
        }
        if (successGcal) {
            successGcal.href = LUNCH_AND_LEARN_MEET.gcalUrl;
        }
    };
    syncSuccessLunchMeet();

    // Update any dossier status pills on the page
    if (window.ThriveCoachingDossier && typeof window.ThriveCoachingDossier.refreshStatusBadges === 'function') {
        window.ThriveCoachingDossier.refreshStatusBadges();
    }
};

// =========================================================================
// CONNECTED 3-STEP COACHING DOSSIER ("Copy Master AI Coaching Prompt")
// =========================================================================
(function initCoachingDossierGlobal() {
    const DOSSIER_KEY = 'thrive_coaching_dossier_v1';

    const safeParseJSON = (raw) => {
        if (!raw) return null;
        try { return JSON.parse(raw); } catch (_) { return null; }
    };

    const copyTextWithFallback = async (text) => {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (_) { }
        }
        try {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.top = '-9999px';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            if (typeof textarea.setSelectionRange === 'function') {
                textarea.setSelectionRange(0, textarea.value.length);
            }
            const ok = Boolean(document.execCommand && document.execCommand('copy'));
            document.body.removeChild(textarea);
            return ok;
        } catch (_) {
            return false;
        }
    };

    const HOPE_QUESTION_LABELS = {
        ops_home: '1.1 Home (Places)',
        ops_neighborhood: '1.2 Neighborhood (Places)',
        ops_thirdspaces: '1.3 Third Spaces (Places)',
        ops_functionality: '2.1 Functionality (Body)',
        ops_energy: '2.2 Energy & Vitality (Body)',
        ops_bodyimage: '2.3 Body Image (Body)',
        ops_finances: '3.1 Finances (Resources)',
        ops_technology: '3.2 Technology (Resources)',
        ops_essentials: '3.3 Essentials (Resources)',
        irs_mindset: '4.1 Mindset (Self)',
        irs_identity: '4.2 Identity (Self)',
        irs_goals: '4.3 Goals (Self)',
        irs_coreconnections: '5.1 Inner Circle (Others)',
        irs_socialnetwork: '5.2 Social Network (Others)',
        irs_community: '5.3 Community (Others)',
        irs_hobbies: '6.1 Hobbies (Life)',
        irs_habits: '6.2 Habits (Life)',
        irs_havetos: '6.3 Have-Tos (Life)',
        flex_gas: 'Q19 Gang Affinity Score (GAS)',
        flex_pss: 'Q20 Psychological Safety Score (PSS)'
    };

    const safeGetStorageItem = (storageType, key) => {
        try {
            if (storageType === 'session' && typeof sessionStorage !== 'undefined' && sessionStorage) {
                return sessionStorage.getItem(key);
            }
            if (typeof localStorage !== 'undefined' && localStorage) {
                return localStorage.getItem(key);
            }
        } catch (_) { }
        return null;
    };

    const normalizePracticeAuditPayload = (auditData) => {
        if (!auditData || typeof auditData !== 'object' || Array.isArray(auditData)) return null;
        const rawFirst = String(auditData.first || auditData.fn || auditData.firstName || '').trim();
        const first = rawFirst === 'Friend' ? '' : rawFirst;
        const last = String(auditData.last || auditData.ln || auditData.lastName || '').trim();
        const email = String(auditData.email || auditData.em || '').trim();
        const organization = String(auditData.organization || auditData.org || '').trim();

        let ratings = null;
        if (Array.isArray(auditData.ratings) && auditData.ratings.length >= 3) {
            const parsedRatings = auditData.ratings.slice(0, 3).map(v => {
                const n = Number(v);
                return Number.isFinite(n) && n >= 1 && n <= 5 ? n : null;
            });
            if (parsedRatings.some(n => n !== null)) {
                ratings = parsedRatings;
            }
        }

        const rawPrios = Array.isArray(auditData.priorities)
            ? auditData.priorities
            : (Array.isArray(auditData.votes) ? auditData.votes : (auditData.vote ? [auditData.vote] : []));
        const priorities = rawPrios
            .map(p => String(p || '').trim())
            .filter(Boolean);

        const hasMeaningfulData = Boolean(
            ratings ||
            priorities.length > 0 ||
            first ||
            last ||
            email ||
            organization
        );
        if (!hasMeaningfulData) return null;

        return {
            completedAt: auditData.completedAt || auditData.votedAt || auditData.timestamp || new Date().toISOString(),
            first,
            last,
            email,
            organization,
            ratings,
            priorities
        };
    };

    const derivePracticeAuditFromStorage = () => {
        const sessionObj = safeParseJSON(safeGetStorageItem('session', 'solThrive'));
        const votesObj = safeParseJSON(safeGetStorageItem('local', 'solThriveVotes'));
        const leadObj = safeParseJSON(safeGetStorageItem('local', 'solThriveLead'));
        const localObj = safeParseJSON(safeGetStorageItem('local', 'solThrive'));

        const sources = [votesObj, sessionObj, leadObj, localObj].filter(s => s && typeof s === 'object' && !Array.isArray(s));
        if (sources.length === 0) return null;

        const combined = {};
        sources.slice().reverse().forEach(src => {
            Object.assign(combined, src);
        });
        if (votesObj && Array.isArray(votesObj.priorities) && votesObj.priorities.length > 0) {
            combined.priorities = votesObj.priorities;
        }
        return normalizePracticeAuditPayload(combined);
    };

    const normalizeFlowSurveyPayload = (flowData) => {
        if (!flowData || typeof flowData !== 'object') return null;
        const problem = String(flowData.problem || flowData.problemStatement || '').trim();
        const dims = {
            Agency: typeof flowData.dimensions?.Agency === 'number' ? flowData.dimensions.Agency : (typeof flowData.agencyScore === 'number' ? flowData.agencyScore : undefined),
            Actions: typeof flowData.dimensions?.Actions === 'number' ? flowData.dimensions.Actions : (typeof flowData.actionsScore === 'number' ? flowData.actionsScore : undefined),
            Support: typeof flowData.dimensions?.Support === 'number' ? flowData.dimensions.Support : (typeof flowData.supportScore === 'number' ? flowData.supportScore : undefined),
            Tools: typeof flowData.dimensions?.Tools === 'number' ? flowData.dimensions.Tools : (typeof flowData.toolsScore === 'number' ? flowData.toolsScore : undefined)
        };
        const hasDims = Object.values(dims).some(v => typeof v === 'number');
        const normalized = {
            ...flowData,
            problem,
            problemStatement: problem
        };
        if (hasDims) {
            normalized.dimensions = dims;
            if (typeof dims.Agency === 'number') normalized.agencyScore = dims.Agency;
            if (typeof dims.Actions === 'number') normalized.actionsScore = dims.Actions;
            if (typeof dims.Support === 'number') normalized.supportScore = dims.Support;
            if (typeof dims.Tools === 'number') normalized.toolsScore = dims.Tools;

            const scoredList = Object.entries(dims)
                .filter(([, val]) => typeof val === 'number' && Number.isFinite(val))
                .sort((a, b) => b[1] - a[1]);
            if (scoredList.length > 0) {
                if (!normalized.strongestDimension) {
                    normalized.strongestDimension = `${scoredList[0][0]} (${scoredList[0][1]}/25)`;
                }
                if (!normalized.lowestDimension) {
                    const low = scoredList[scoredList.length - 1];
                    normalized.lowestDimension = `${low[0]} (${low[1]}/25)`;
                }
            }
        }
        return normalized;
    };

    const computeHopeIndexFromAnswers = (ansObj, reflObj, completedAt) => {
        if (!ansObj || typeof ansObj !== 'object') return null;
        const opsKeys = ['ops_home', 'ops_neighborhood', 'ops_thirdspaces', 'ops_functionality', 'ops_energy', 'ops_bodyimage', 'ops_finances', 'ops_technology', 'ops_essentials'];
        const irsKeys = ['irs_mindset', 'irs_identity', 'irs_goals', 'irs_coreconnections', 'irs_socialnetwork', 'irs_community', 'irs_hobbies', 'irs_habits', 'irs_havetos'];
        const parseVal = (v) => {
            if (v == null) return null;
            const n = typeof v === 'object' ? parseFloat(v.value ?? v.score ?? v.rating) : parseFloat(v);
            return Number.isFinite(n) && n > 0 ? n : null;
        };
        const coreRatedCount = [...opsKeys, ...irsKeys].filter(k => parseVal(ansObj[k]) !== null).length;
        if (coreRatedCount < 18) return null;

        const opsSum = opsKeys.reduce((s, k) => s + (parseVal(ansObj[k]) || 0), 0);
        const irsSum = irsKeys.reduce((s, k) => s + (parseVal(ansObj[k]) || 0), 0);
        const opsScore50 = Math.round((opsSum / 45) * 50);
        const irsScore50 = Math.round((irsSum / 45) * 50);
        const totalHoPEScore100 = opsScore50 + irsScore50;
        const coreAvg = (opsSum + irsSum) / 18;
        const tierText = coreAvg >= 4.0 ? 'THRIVING' : coreAvg >= 3.0 ? 'STABILIZING' : coreAvg >= 2.0 ? 'SURVIVING' : 'CRITICAL';

        const dimGroups = [
            { name: 'Dimension 1: Places', space: 'Outer Physical Space (OPS)', keys: ['ops_home', 'ops_neighborhood', 'ops_thirdspaces'] },
            { name: 'Dimension 2: Body', space: 'Outer Physical Space (OPS)', keys: ['ops_functionality', 'ops_energy', 'ops_bodyimage'] },
            { name: 'Dimension 3: Resources', space: 'Outer Physical Space (OPS)', keys: ['ops_finances', 'ops_technology', 'ops_essentials'] },
            { name: 'Dimension 4: Self', space: 'Inner Relational Space (IRS)', keys: ['irs_mindset', 'irs_identity', 'irs_goals'] },
            { name: 'Dimension 5: Others', space: 'Inner Relational Space (IRS)', keys: ['irs_coreconnections', 'irs_socialnetwork', 'irs_community'] },
            { name: 'Dimension 6: Life', space: 'Inner Relational Space (IRS)', keys: ['irs_hobbies', 'irs_habits', 'irs_havetos'] }
        ];
        const dimensions = dimGroups.map(g => {
            const vals = g.keys.map(k => parseVal(ansObj[k])).filter(v => v !== null);
            return {
                name: g.name,
                space: g.space,
                score: vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null
            };
        });
        let lowestDimension = null;
        let highestDimension = null;
        dimensions.forEach(d => {
            if (d.score !== null) {
                if (!lowestDimension || d.score < lowestDimension.score) lowestDimension = { name: d.name, score: d.score, space: d.space };
                if (!highestDimension || d.score > highestDimension.score) highestDimension = { name: d.name, score: d.score, space: d.space };
            }
        });
        const flexGasScore = parseVal(ansObj.flex_gas);
        const flexPssScore = parseVal(ansObj.flex_pss);
        const flexGasLabel = flexGasScore == null ? 'Unrated' : (flexGasScore >= 4.0 ? 'Triumphant' : flexGasScore >= 2.5 ? 'Torn' : 'Trapped');
        const flexPssLabel = flexPssScore == null ? 'Unrated' : (flexPssScore >= 4.0 ? 'Fearless' : flexPssScore >= 2.5 ? 'Free-ish' : 'Fear');

        return {
            completedAt: completedAt || new Date().toISOString(),
            totalHoPEScore100,
            opsScore50,
            irsScore50,
            tierText,
            lowestDimension,
            highestDimension,
            flexGasScore,
            flexGasLabel,
            flexPssScore,
            flexPssLabel,
            dimensions,
            reflections: reflObj || {}
        };
    };

    const deriveFromSavedStates = (dossier) => {
        const merged = { ...(dossier || {}) };

        // 0. Derive Practice Readiness & Community Blueprint Audit (Section 00)
        const storedAudit = derivePracticeAuditFromStorage();
        if (merged.practiceAudit) {
            const normExplicit = normalizePracticeAuditPayload(merged.practiceAudit);
            if (normExplicit && storedAudit) {
                merged.practiceAudit = normalizePracticeAuditPayload({ ...storedAudit, ...normExplicit });
            } else {
                merged.practiceAudit = normExplicit || storedAudit;
            }
        } else if (storedAudit) {
            merged.practiceAudit = storedAudit;
        }

        if (merged.flowSurvey) {
            merged.flowSurvey = normalizeFlowSurveyPayload(merged.flowSurvey);
        }

        // 1. Derive from thrive_flow_survey_state_v1 if not already present (only when all 20 questions are answered)
        if (!merged.flowSurvey) {
            const flowState = safeParseJSON(safeGetStorageItem('local', 'thrive_flow_survey_state_v1'));
            if (
                flowState &&
                Array.isArray(flowState.scores) &&
                flowState.scores.length === 20 &&
                Array.isArray(flowState.answered) &&
                flowState.answered.length === 20 &&
                flowState.answered.every(Boolean)
            ) {
                const sc = flowState.scores.map(n => Number(n) || 0);
                const total = sc.reduce((a, b) => a + b, 0);
                const target = Math.round(total + 0.6 * (100 - total));
                merged.flowSurvey = normalizeFlowSurveyPayload({
                    completedAt: flowState.updatedAt || flowState.savedAt || new Date().toISOString(),
                    problem: flowState.problemDescription || '',
                    metaphor: flowState.metaphorText || flowState.metaphorValue || '',
                    metaphorDesc: flowState.metaphorDesc || '',
                    currentScore: total,
                    targetScore: target,
                    dimensions: {
                        Agency: sc.slice(0, 5).reduce((a, b) => a + b, 0),
                        Actions: sc.slice(5, 10).reduce((a, b) => a + b, 0),
                        Support: sc.slice(10, 15).reduce((a, b) => a + b, 0),
                        Tools: sc.slice(15, 20).reduce((a, b) => a + b, 0)
                    }
                });
            }
        }

        // 2. Derive from thrive_profile_state_v1 if not already present
        const profState = safeParseJSON(safeGetStorageItem('local', 'thrive_profile_state_v1'));
        if (!merged.thriveReport) {
            if (profState && profState.reportData && typeof profState.reportData === 'object') {
                const rd = profState.reportData;
                const hasAny = ['traits', 'hobbies', 'relationships', 'interests', 'values', 'experiences'].some(k => rd[k] && String(rd[k]).trim());
                if (hasAny) {
                    const interviewee = String(profState.userDetails?.interviewee || '').trim();
                    const interviewer = String(profState.userDetails?.interviewer || '').trim();
                    const email = String(profState.userDetails?.email || '').trim();
                    merged.thriveReport = {
                        completedAt: profState.savedAt || new Date().toISOString(),
                        interviewee,
                        interviewer,
                        email,
                        userDetails: {
                            interviewee,
                            interviewer,
                            email
                        },
                        pillars: {
                            traits: rd.traits || '',
                            hobbies: rd.hobbies || '',
                            relationships: rd.relationships || '',
                            interests: rd.interests || '',
                            values: rd.values || '',
                            experiences: rd.experiences || ''
                        }
                    };
                }
            }
        } else if (merged.thriveReport && typeof merged.thriveReport === 'object') {
            const tr = merged.thriveReport;
            const interviewee = String(tr.interviewee || tr.userDetails?.interviewee || profState?.userDetails?.interviewee || '').trim();
            const interviewer = String(tr.interviewer || tr.userDetails?.interviewer || profState?.userDetails?.interviewer || '').trim();
            const email = String(tr.email || tr.userDetails?.email || profState?.userDetails?.email || '').trim();
            merged.thriveReport = {
                ...tr,
                interviewee,
                interviewer,
                email,
                userDetails: {
                    ...(tr.userDetails || {}),
                    interviewee,
                    interviewer,
                    email
                }
            };
        }

        // 3. Derive from thrive_hope_survey_state_v1 if not already present
        if (!merged.hopeIndex) {
            const hopeState = safeParseJSON(safeGetStorageItem('local', 'thrive_hope_survey_state_v1'));
            if (hopeState) {
                if (hopeState.summary && typeof hopeState.summary.totalHoPEScore100 === 'number') {
                    merged.hopeIndex = hopeState.summary;
                } else {
                    const histList = Array.isArray(hopeState.surveyHistory)
                        ? hopeState.surveyHistory
                        : (Array.isArray(hopeState.history) ? hopeState.history : []);
                    const latestHist = histList.length > 0 ? histList[histList.length - 1] : null;
                    const ans = (latestHist && latestHist.answers) || hopeState.answers || {};
                    const refl = (latestHist && latestHist.reflections) || hopeState.reflections || {};
                    const derivedHope = computeHopeIndexFromAnswers(ans, refl, hopeState.updatedAt);
                    if (derivedHope) {
                        merged.hopeIndex = derivedHope;
                    }
                }
            }
        }

        return merged;
    };

    const readDossier = () => {
        try {
            const raw = safeParseJSON(safeGetStorageItem('local', DOSSIER_KEY)) || {};
            return deriveFromSavedStates(raw);
        } catch (_) {
            return {};
        }
    };

    const writeDossier = (updater) => {
        try {
            const current = readDossier();
            const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
            next.updatedAt = new Date().toISOString();
            if (typeof localStorage !== 'undefined' && localStorage) {
                localStorage.setItem(DOSSIER_KEY, JSON.stringify(next));
            }
            refreshStatusBadges();
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('thrive-dossier-updated', { detail: next }));
            }
            return next;
        } catch (_) {
            return {};
        }
    };

    const savePracticeAudit = (auditData) => {
        const normalized = normalizePracticeAuditPayload(auditData);
        if (!normalized) return readDossier();
        return writeDossier(prev => ({
            ...prev,
            practiceAudit: {
                ...(prev.practiceAudit || {}),
                ...normalized,
                completedAt: normalized.completedAt || new Date().toISOString()
            }
        }));
    };

    const resolveSavedParticipantLead = (fallbackEmail, fallbackName) => {
        const storedWaiver = safeParseJSON(safeGetStorageItem('local', 'thrive_waiver_status_v1')) || {};
        const storedPrefill = safeParseJSON(safeGetStorageItem('local', 'thrive_enrollment_prefill_v1')) || {};
        const storedSolLead = safeParseJSON(safeGetStorageItem('local', 'solThriveLead')) || safeParseJSON(safeGetStorageItem('local', 'solThrive')) || {};
        const email = String(fallbackEmail || storedWaiver.email || storedPrefill.email || storedSolLead.em || storedSolLead.email || '').trim();
        const rawName = String(fallbackName || storedWaiver.fullName || [storedPrefill.fn, storedPrefill.ln].filter(Boolean).join(' ') || [storedSolLead.fn, storedSolLead.ln].filter(Boolean).join(' ') || '').trim();
        const parts = rawName.split(/\s+/).filter(Boolean);
        return {
            fn: storedPrefill.fn || storedSolLead.fn || (parts[0] || ''),
            ln: storedPrefill.ln || storedSolLead.ln || (parts.slice(1).join(' ') || ''),
            em: email,
            ph: storedWaiver.phone || storedPrefill.phone || storedSolLead.ph || storedSolLead.phone || '',
            org: storedWaiver.org || storedPrefill.org || storedSolLead.org || storedSolLead.organization || ''
        };
    };

    const syncAssessmentCompletionToCrm = (sourceKey, assessmentName, assessmentScore, leadOverrides = {}) => {
        try {
            if (typeof fetch !== 'function' || typeof window === 'undefined') return;
            const lead = resolveSavedParticipantLead(leadOverrides.em, leadOverrides.name);
            if (!lead.em || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.em)) return;

            const dedupeKey = `thrive_crm_sync_${sourceKey}`;
            const sig = `${lead.em}:${String(assessmentScore || 'done')}`;
            try {
                if (window.sessionStorage && window.sessionStorage.getItem(dedupeKey) === sig) return;
                if (window.sessionStorage) window.sessionStorage.setItem(dedupeKey, sig);
            } catch (_) { }

            const summary = getCompletionSummary();
            const completedList = [
                summary.hasProfile ? 'THRiVE Report' : '',
                summary.hasFlow ? 'Flow Survey' : '',
                summary.hasHope ? 'HoPE Index' : ''
            ].filter(Boolean).join(', ');

            const shieldPayload = window.ThriveBotShield && typeof window.ThriveBotShield.getPassivePayload === 'function'
                ? window.ThriveBotShield.getPassivePayload(document.body)
                : undefined;

            fetch('/api/event', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                keepalive: true,
                body: JSON.stringify({
                    type: 'assessment',
                    ts: new Date().toISOString(),
                    lead,
                    data: {
                        source: sourceKey,
                        assessment_name: assessmentName,
                        assessment_score: assessmentScore != null ? assessmentScore : '',
                        completed_assessments: completedList || assessmentName,
                        message: `${assessmentName} completed (${assessmentScore != null ? assessmentScore : 'Recorded'}) | Completed: ${completedList || assessmentName}`
                    },
                    _shield: shieldPayload
                })
            }).catch(() => { });
        } catch (_) { }
    };

    const saveFlowSurvey = (flowData) => {
        const normalized = normalizeFlowSurveyPayload(flowData) || {};
        const next = writeDossier(prev => ({
            ...prev,
            flowSurvey: {
                completedAt: new Date().toISOString(),
                ...normalized
            }
        }));
        const scoreVal = typeof normalized.currentScore === 'number' ? normalized.currentScore : (normalized.baselineScore ?? '');
        if (scoreVal !== '' || normalized.problem || normalized.problemStatement) {
            syncAssessmentCompletionToCrm('flow-survey-complete', 'Flow Survey', scoreVal);
        }
        return next;
    };

    const saveThriveReport = (reportPayload = {}) => {
        const pillars = reportPayload.pillars || reportPayload.reportData || {};
        const interviewee = String(reportPayload.interviewee || reportPayload.userDetails?.interviewee || '').trim();
        const interviewer = String(reportPayload.interviewer || reportPayload.userDetails?.interviewer || '').trim();
        const email = String(reportPayload.email || reportPayload.userDetails?.email || '').trim();
        const userDetails = {
            interviewee,
            interviewer,
            email
        };
        const next = writeDossier(prev => ({
            ...prev,
            thriveReport: {
                completedAt: reportPayload.completedAt || prev.thriveReport?.completedAt || new Date().toISOString(),
                ...reportPayload,
                interviewee,
                interviewer,
                email,
                userDetails,
                pillars
            }
        }));
        const filledPillars = Object.values(pillars || {}).filter(v => v && String(v).trim().length > 0).length;
        if (filledPillars > 0) {
            syncAssessmentCompletionToCrm('thrive-report-complete', '6-Pillar THRiVE Report', `${filledPillars}/6 pillars`, {
                em: email,
                name: interviewee
            });
        }
        return next;
    };

    const saveHopeIndex = (hopePayload) => {
        const next = writeDossier(prev => ({
            ...prev,
            hopeIndex: {
                completedAt: new Date().toISOString(),
                ...hopePayload
            }
        }));
        if (hopePayload && typeof hopePayload.totalHoPEScore100 === 'number') {
            syncAssessmentCompletionToCrm('hope-index-complete', 'HoPE Index', hopePayload.totalHoPEScore100);
        }
        return next;
    };

    const getCompletionSummary = (customDossier) => {
        const d = customDossier ? deriveFromSavedStates(customDossier) : readDossier();
        const hasPracticeAudit = Boolean(
            d.practiceAudit && (
                (Array.isArray(d.practiceAudit.ratings) && d.practiceAudit.ratings.some(n => typeof n === 'number' && n > 0)) ||
                (Array.isArray(d.practiceAudit.priorities) && d.practiceAudit.priorities.length > 0)
            )
        );
        const hasFlow = Boolean(d.flowSurvey && (d.flowSurvey.problem || d.flowSurvey.problemStatement || typeof d.flowSurvey.currentScore === 'number'));
        const hasProfile = Boolean(
            d.thriveReport &&
            d.thriveReport.pillars &&
            Object.values(d.thriveReport.pillars).some(v => v && String(v).trim().length > 0)
        );
        const hasHope = Boolean(d.hopeIndex && typeof d.hopeIndex.totalHoPEScore100 === 'number');
        const count = (hasFlow ? 1 : 0) + (hasProfile ? 1 : 0) + (hasHope ? 1 : 0);
        const totalCompleted = count + (hasPracticeAudit ? 1 : 0);
        return { count, totalCompleted, hasPracticeAudit, hasFlow, hasProfile, hasHope, dossier: d };
    };

    const getTierLabel = (score25) => {
        if (score25 >= 15) return 'High / Superpower';
        if (score25 >= 11) return 'Steady / Middle';
        return 'Low / Friction Drop';
    };

    const countPillarItems = (text) => {
        const cleaned = String(text || '').trim();
        if (!cleaned) return 0;
        const lines = cleaned.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length > 1) return lines.length;
        return cleaned.split(/[,;•]+/).map(s => s.trim()).filter(Boolean).length;
    };

    const buildMasterPrompt = (customDossier) => {
        const { count, totalCompleted, hasPracticeAudit, hasFlow, hasProfile, hasHope, dossier } = getCompletionSummary(customDossier);
        const pa = dossier.practiceAudit || {};
        const tr = dossier.thriveReport || {};
        const fullName = [pa.first, pa.last].filter(Boolean).join(' ').trim() || tr.interviewee || 'Unspecified';
        const orgLabel = pa.organization || '5 to THRiVE Practitioner Lab';
        const contactEmail = pa.email || tr.email || 'Unspecified';
        const lines = [];

        lines.push('================================================================================');
        lines.push('5 TO THRiVE PRACTITIONER LAB • CLINICAL DOSSIER & HOMEWORK SUBMISSION');
        lines.push('Destination: LearnWorlds Review Center & Personos AI Execution Engine');
        lines.push('================================================================================');
        lines.push(`Exported: ${new Date().toISOString()}`);
        lines.push(`Practitioner / Client: ${fullName}`);
        lines.push(`Organization / Cohort: ${orgLabel}`);
        lines.push(`Contact Email: ${contactEmail}`);
        lines.push(`Diagnostic Baseline Progress: ${totalCompleted} of 4 Sections Recorded (${[
            hasPracticeAudit ? '✓ Section 0: Practice Audit' : '○ Section 0: Practice Audit',
            hasFlow ? '✓ Step 1: Flow Survey' : '○ Step 1: Flow Survey',
            hasProfile ? '✓ Step 2: THRiVE Report' : '○ Step 2: THRiVE Report',
            hasHope ? '✓ Step 3: HoPE Index' : '○ Step 3: HoPE Index'
        ].join(' | ')})`);
        lines.push('');

        // SECTION 0: PRACTICE READINESS & COMMUNITY BLUEPRINT AUDIT
        lines.push('--------------------------------------------------------------------------------');
        lines.push('0. SECTION 00 — PRACTICE READINESS & COMMUNITY BLUEPRINT AUDIT (results.html)');
        lines.push('--------------------------------------------------------------------------------');
        if (hasPracticeAudit) {
            const ratings = Array.isArray(pa.ratings) ? pa.ratings : [null, null, null];
            lines.push(`• Between-Session Engagement Without Prompting: ${ratings[0] != null ? `${ratings[0]} / 5` : 'Unrated'} (Community Consensus: 84%)`);
            lines.push(`• Clients Seeking Unverified AI / Search for Distress: ${ratings[1] != null ? `${ratings[1]} / 5` : 'Unrated'} (Community Consensus: 94%)`);
            lines.push(`• Guardrailed, HIPAA-Compliant AI Co-Pilot & DAP Notes: ${ratings[2] != null ? `${ratings[2]} / 5` : 'Unrated'} (Community Consensus: 89%)`);
            lines.push(`• Voted Blueprint Priorities: ${Array.isArray(pa.priorities) && pa.priorities.length > 0 ? pa.priorities.join(', ') : 'None selected yet'}`);
        } else {
            lines.push('[Not yet completed on this device — Complete the Practice Readiness & Community Blueprint Audit at results.html or funnel.html.]');
        }
        lines.push('');

        // SECTION 1: FLOW SURVEY
        lines.push('--------------------------------------------------------------------------------');
        lines.push('1. SECTION 01 — THE FLOW SURVEY (FRICTION & FLOW DIAGNOSTIC) (survey.html)');
        lines.push('--------------------------------------------------------------------------------');
        if (hasFlow) {
            const fs = normalizeFlowSurveyPayload(dossier.flowSurvey) || dossier.flowSurvey;
            if (fs.problem) {
                lines.push(`• Primary "Ugg" Friction Point ("What Is It?"): "${fs.problem}"`);
            }
            if (fs.metaphor) {
                lines.push(`• Chosen Experience Metaphor ("What Is It Like?"): ${fs.metaphor}${fs.metaphorDesc ? ` — ${fs.metaphorDesc}` : ''}`);
            }
            if (typeof fs.currentScore === 'number') {
                const target = typeof fs.targetScore === 'number'
                    ? fs.targetScore
                    : Math.round(fs.currentScore + 0.6 * (100 - fs.currentScore));
                lines.push(`• Current Flow Score: ${fs.currentScore} / 100 (THRiVE 60% Friction-Reduction Target: ${target} / 100)`);
            }
            if (fs.dimensions) {
                lines.push('• 4-Dimension Flow Breakdown (0–25 Scale):');
                ['Agency', 'Actions', 'Support', 'Tools'].forEach(dim => {
                    if (typeof fs.dimensions[dim] === 'number') {
                        const s = fs.dimensions[dim];
                        lines.push(`  - ${dim}: ${s} / 25 (${getTierLabel(s)})`);
                    }
                });
            }
            if (fs.strongestDimension) {
                lines.push(`• Strongest Flow Anchor: ${fs.strongestDimension}`);
            }
            if (fs.lowestDimension) {
                lines.push(`• Primary Friction Drop: ${fs.lowestDimension}`);
            }
        } else {
            lines.push('[Not yet completed on this device — Complete the 3-minute Flow Survey at survey.html to pinpoint specific friction and Agency/Actions/Support/Tools scores.]');
        }
        lines.push('');

        // SECTION 2: THRIVE REPORT
        lines.push('--------------------------------------------------------------------------------');
        lines.push('2. SECTION 02 — THE THRiVE REPORT (6-PILLAR STRENGTHS INVENTORY) (profile.html)');
        lines.push('--------------------------------------------------------------------------------');
        if (hasProfile) {
            if (tr.interviewee || tr.interviewer) {
                lines.push(`• Client / Interviewee: ${tr.interviewee || 'Unspecified'}${tr.interviewer ? ` (Interviewed by: ${tr.interviewer})` : ''}`);
            }
            if (tr.email) {
                lines.push(`• Contact Email: ${tr.email}`);
            }
            lines.push('• Clinical Quota Guideline: 3 to 5 Verified Items Per Pillar');
            const pillarLabels = [
                ['traits', 'Traits (T) — Core Qualities & Innate Superpowers'],
                ['hobbies', 'Hobbies (H) — Flow-State Energy Generators'],
                ['relationships', 'Relationships (R) — Supportive Cast & Accountability Mirrors'],
                ['interests', 'Interests (I) — Intellectual Curiosity Compass'],
                ['values', 'Values (V) — Non-Negotiable Operating Principles'],
                ['experiences', 'Experiences (E) — Crucible Moments & Highlight Reel']
            ];
            pillarLabels.forEach(([key, label]) => {
                const val = tr.pillars?.[key] ? String(tr.pillars[key]).trim() : '';
                const itemCount = countPillarItems(val);
                const countSuffix = itemCount > 0 ? ` [${itemCount} item${itemCount === 1 ? '' : 's'} logged]` : '';
                lines.push(`• ${label}${countSuffix}:`);
                lines.push(val ? `  ${val.replace(/\r?\n/g, '\n  ')}` : '  (Not yet recorded)');
            });
        } else {
            lines.push('[Not yet completed on this device — Build the 6-pillar THRiVE Strengths Report at profile.html across Traits, Hobbies, Relationships, Interests, Values, and Experiences.]');
        }
        lines.push('');

        // SECTION 3: HOPE INDEX
        lines.push('--------------------------------------------------------------------------------');
        lines.push('3. SECTION 03 — THE HoPE INDEX (20 LIFE ANCHORS & CONTEXTUAL LAYERING) (hope-survey.html)');
        lines.push('--------------------------------------------------------------------------------');
        if (hasHope) {
            const hi = dossier.hopeIndex;
            lines.push(`• Total HoPE Capacity Score: ${hi.totalHoPEScore100}% (${hi.tierText || 'ASSESSED'})`);
            lines.push(`• Space Balance: Outer Physical Space (OPS) = ${hi.opsScore50}/50 | Inner Relational Space (IRS) = ${hi.irsScore50}/50`);
            if (hi.highestDimension) {
                lines.push(`• Strongest Resilience Anchor: ${hi.highestDimension.name} (${Number(hi.highestDimension.score).toFixed(1)} / 5.0)`);
            }
            if (hi.lowestDimension) {
                lines.push(`• Priority Growth Focus Area: ${hi.lowestDimension.name} (${Number(hi.lowestDimension.score).toFixed(1)} / 5.0 in ${hi.lowestDimension.space || 'HoPE Index'})`);
            }
            if (Array.isArray(hi.dimensions) && hi.dimensions.length > 0) {
                lines.push('• 6 Core Dimension Averages (0–5.0 Scale):');
                hi.dimensions.forEach(d => {
                    if (d && d.name) {
                        const scStr = (d.score !== null && d.score !== undefined) ? `${Number(d.score).toFixed(1)} / 5.0` : 'Unrated';
                        lines.push(`  - ${d.name} (${d.space || ''}): ${scStr}`);
                    }
                });
            }
            lines.push('• Contextual Layering (Flex Slots):');
            lines.push(`  - Q19 Gang Affinity Score (GAS): ${hi.flexGasScore != null ? `${Number(hi.flexGasScore).toFixed(1)} / 5.0 (${hi.flexGasLabel || ''})` : 'Unrated'}`);
            lines.push(`  - Q20 Psychological Safety Score (PSS): ${hi.flexPssScore != null ? `${Number(hi.flexPssScore).toFixed(1)} / 5.0 (${hi.flexPssLabel || ''})` : 'Unrated'}`);
            if (Array.isArray(hi.reflections) && hi.reflections.length > 0) {
                lines.push('• Client Personal Reflections & Notes:');
                hi.reflections.forEach(r => {
                    if (r && r.text) {
                        lines.push(`  - ${r.title || r.dimension || 'Note'}${r.score != null ? ` (${Number(r.score).toFixed(1)}/5.0)` : ''}: ${r.text}`);
                    }
                });
            } else if (hi.reflections && typeof hi.reflections === 'object') {
                const reflKeys = Object.keys(hi.reflections).filter(k => String(hi.reflections[k] || '').trim().length > 0);
                if (reflKeys.length > 0) {
                    lines.push('• Client Personal Reflections & Notes:');
                    reflKeys.forEach(k => {
                        const readableKey = HOPE_QUESTION_LABELS[k] || k;
                        lines.push(`  - ${readableKey}: ${String(hi.reflections[k]).trim()}`);
                    });
                }
            }
        } else {
            lines.push('[Not yet completed on this device — Complete the 20-question HoPE Index at hope-survey.html to benchmark Outer Physical Space, Inner Relational Space, and Psychological Safety.]');
        }
        lines.push('');

        // SECTION 4: PERSONOS AI & LEARNWORLDS DIRECTIVES
        lines.push('--------------------------------------------------------------------------------');
        lines.push('4. SECTION 04 — PERSONOS AI EXECUTION ENGINE & LEARNWORLDS HOMEWORK DIRECTIVE');
        lines.push('--------------------------------------------------------------------------------');
        lines.push('Please act as my 5 to THRiVE Clinical Force Multiplier and Corner Coach (grounded in SOL Theory, RellaFit, The Strengths Model, and CYNEFIN):');
        lines.push('1. Grounding in the Observer Stance ("Rate the Level, Not the Player"): Validate the environmental and relational friction documented above without pathologizing the individual.');
        lines.push('2. Strengths-First Synthesis: Anchor the 6 THRiVE pillars (Traits, Hobbies, Relationships, Interests, Values, Experiences) and strongest Flow/HoPE dimensions directly against the primary friction drop.');
        lines.push('3. Five Simple, Practical, and Fun (SPF) Action Board Steps: Formulate 5 concrete micro-experiments for the 167 hours between clinical sessions to reduce friction by 60%.');
        lines.push('4. Automated Clinical DAP Note Draft: Structure session insights into audit-ready Data, Assessment, and Plan sections for practitioner review and LearnWorlds Review Center submission.');
        lines.push('================================================================================');

        return lines.join('\n');
    };

    const refreshStatusBadges = () => {
        if (typeof document === 'undefined') return;
        const { count, hasPracticeAudit, hasFlow, hasProfile, hasHope } = getCompletionSummary();
        document.querySelectorAll('[data-dossier-status]').forEach(el => {
            if (count === 0 && !hasPracticeAudit) {
                el.textContent = 'Ready to combine your baseline diagnostics (0/3 core tools saved)';
            } else {
                const names = [
                    hasPracticeAudit ? 'Practice Audit' : null,
                    hasFlow ? 'Flow Survey' : null,
                    hasProfile ? 'THRiVE Report' : null,
                    hasHope ? 'HoPE Index' : null
                ].filter(Boolean).join(' + ');
                el.textContent = `${count}/3 Core Diagnostics Ready (${names})`;
            }
        });
    };

    let isGlobalSharing = false;

    const isShareAbortError = (err) => {
        if (!err) return false;
        const name = String(err.name || '');
        const msg = String(err.message || '').toLowerCase();
        return (
            name === 'AbortError' ||
            name === 'InvalidStateError' ||
            msg.includes('aborterror') ||
            msg.includes('invalidstateerror') ||
            msg.includes('earlier share') ||
            msg.includes('cancel') ||
            msg.includes('aborted')
        );
    };

    const canNativeShare = (sharePayload) => {
        if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
            return false;
        }
        if (typeof navigator.canShare === 'function' && sharePayload) {
            try {
                return Boolean(navigator.canShare(sharePayload));
            } catch (_) {
                return true;
            }
        }
        return true;
    };

    const setDossierBtnFeedback = (triggerBtn, feedbackText, fallbackDefaultLabel, isSuccess = true) => {
        if (!triggerBtn || typeof triggerBtn !== 'object' || !('textContent' in triggerBtn)) return;
        const labelEl = typeof triggerBtn.querySelector === 'function'
            ? (triggerBtn.querySelector('.master-prompt-btn-label') || triggerBtn.querySelector('.share-btn-label'))
            : null;
        if (!triggerBtn.dataset) triggerBtn.dataset = {};
        if (!triggerBtn.dataset.defaultLabel) {
            triggerBtn.dataset.defaultLabel = labelEl
                ? String(labelEl.textContent || '').trim()
                : String(triggerBtn.textContent || '').trim();
        }
        if (triggerBtn.classList) {
            if (isSuccess !== false && typeof triggerBtn.classList.add === 'function') {
                triggerBtn.classList.add('is-copied');
            } else if (isSuccess === false && typeof triggerBtn.classList.remove === 'function') {
                triggerBtn.classList.remove('is-copied');
            }
        }
        if (labelEl) {
            labelEl.textContent = feedbackText;
        } else {
            triggerBtn.textContent = feedbackText;
        }

        if (triggerBtn._dossierTimeout) {
            clearTimeout(triggerBtn._dossierTimeout);
        }
        triggerBtn._dossierTimeout = setTimeout(() => {
            if (triggerBtn.classList && typeof triggerBtn.classList.remove === 'function') {
                triggerBtn.classList.remove('is-copied');
            }
            const orig = triggerBtn.dataset.defaultLabel || fallbackDefaultLabel;
            if (labelEl) {
                labelEl.textContent = orig;
            } else {
                triggerBtn.textContent = orig;
            }
        }, 2500);
    };

    const announceDossierLiveFeedback = (msg) => {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
        const liveEl = document.getElementById('dossier-export-feedback') || document.getElementById('share-feedback');
        if (!liveEl) return;
        liveEl.textContent = msg;
        if (liveEl._dossierFeedbackTimer) clearTimeout(liveEl._dossierFeedbackTimer);
        liveEl._dossierFeedbackTimer = setTimeout(() => {
            if (liveEl.textContent === msg) liveEl.textContent = '';
        }, 3200);
    };

    const copyMasterPrompt = async (triggerBtn, customDossier) => {
        fireThriveHaptic(15);
        const promptText = buildMasterPrompt(customDossier);
        const ok = await copyTextWithFallback(promptText);
        setDossierBtnFeedback(
            triggerBtn,
            ok ? '✓ Clinical Dossier Copied!' : '⚠️ Clipboard Blocked — Copy Manually',
            '📋 Export / Copy Clinical Dossier for LearnWorlds & Personos',
            ok
        );
        announceDossierLiveFeedback(
            ok
                ? '✓ Clinical Dossier copied to clipboard for LearnWorlds Review Center & Personos AI!'
                : '⚠️ Clipboard blocked — please copy your diagnostic results manually.'
        );
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('thrive-dossier-exported', { detail: { ok, copied: ok, promptText, length: promptText.length } }));
        }
        return { ok, method: 'clipboard', shared: false, copied: ok, canceled: false, promptText, prompt: promptText };
    };

    const shareWithFallback = async (sharePayload = {}, triggerBtn = null, options = {}) => {
        fireThriveHaptic(15);
        const cleanPayload = {};
        if (sharePayload.title) cleanPayload.title = String(sharePayload.title);
        if (sharePayload.text) cleanPayload.text = String(sharePayload.text);
        if (sharePayload.url) cleanPayload.url = String(sharePayload.url);

        const fallbackText = options.fallbackText != null
            ? String(options.fallbackText)
            : [cleanPayload.text, cleanPayload.url].filter(Boolean).join('\n');
        const defaultLabel = options.defaultLabel || '📤 Share Dossier';
        const sharedLabel = options.sharedLabel || 'Shared ✓';
        const copiedLabel = options.copiedLabel || '✓ Clinical Dossier Copied!';

        if (isGlobalSharing || (triggerBtn && triggerBtn._isSharing)) {
            return { ok: false, method: 'share', shared: false, copied: false, canceled: true, text: fallbackText };
        }

        if (canNativeShare(cleanPayload)) {
            isGlobalSharing = true;
            if (triggerBtn) triggerBtn._isSharing = true;
            try {
                await navigator.share(cleanPayload);
                setDossierBtnFeedback(triggerBtn, sharedLabel, defaultLabel, true);
                return { ok: true, method: 'share', shared: true, copied: false, canceled: false, text: fallbackText };
            } catch (err) {
                if (isShareAbortError(err)) {
                    return { ok: false, method: 'share', shared: false, copied: false, canceled: true, text: fallbackText };
                }
                // Non-AbortError falls through to clipboard fallback
            } finally {
                isGlobalSharing = false;
                if (triggerBtn) triggerBtn._isSharing = false;
            }
        }

        const ok = await copyTextWithFallback(fallbackText);
        setDossierBtnFeedback(
            triggerBtn,
            ok ? copiedLabel : '⚠️ Clipboard Blocked — Copy Manually',
            defaultLabel,
            ok
        );
        return { ok, method: 'clipboard', shared: false, copied: ok, canceled: false, text: fallbackText };
    };

    const shareMasterPrompt = async (triggerBtn, customDossier) => {
        const promptText = buildMasterPrompt(customDossier);
        const res = await shareWithFallback(
            {
                title: '5 to THRiVE Practitioner Lab • Clinical Dossier',
                text: promptText
            },
            triggerBtn,
            {
                fallbackText: promptText,
                defaultLabel: '📤 Share Dossier',
                sharedLabel: 'Shared ✓',
                copiedLabel: '✓ Clinical Dossier Copied!'
            }
        );
        return { ...res, promptText };
    };

    window.ThriveCoachingDossier = {
        readDossier,
        savePracticeAudit,
        saveFlowSurvey,
        saveThriveReport,
        saveHopeIndex,
        getCompletionSummary,
        getSummaryStatus: getCompletionSummary,
        buildMasterPrompt,
        buildClinicalDossier: buildMasterPrompt,
        copyMasterPrompt,
        exportClinicalDossier: copyMasterPrompt,
        shareMasterPrompt,
        shareWithFallback,
        canNativeShare,
        isSharing: () => isGlobalSharing,
        copyTextWithFallback,
        triggerHaptic: triggerThriveHaptic,
        refreshStatusBadges,
        refreshPageUI: refreshStatusBadges
    };

    if (typeof document !== 'undefined') {
        document.addEventListener('click', (e) => {
            const shareBtn = e.target && typeof e.target.closest === 'function'
                ? e.target.closest('.share-master-prompt-btn, [data-share-master-prompt]')
                : null;
            if (shareBtn && !shareBtn.hasAttribute('data-react-handled')) {
                e.preventDefault();
                shareMasterPrompt(shareBtn);
                return;
            }

            const btn = e.target && typeof e.target.closest === 'function'
                ? e.target.closest('.copy-master-prompt-btn, .export-dossier-btn, .export-clinical-dossier-btn, [data-export-dossier]')
                : null;
            if (btn && !btn.hasAttribute('data-react-handled') && !btn.hasAttribute('data-inline-dossier-handled')) {
                e.preventDefault();
                copyMasterPrompt(btn);
            }
        });
        window.addEventListener('storage', refreshStatusBadges);
    }
})();

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initThriveUI();
        initHeroMobileSlideshow();
    });
} else {
    initThriveUI();
    initHeroMobileSlideshow();
}

function initHeroMobileSlideshow() {
    const root = document.getElementById('hero-mobile-slideshow');
    const viewport = document.getElementById('hero-slideshow-viewport');
    const track = document.getElementById('hero-slideshow-track');
    if (!root || !viewport || !track) return;

    const originalSlides = Array.from(track.querySelectorAll(':scope > .hero-slide'));
    const count = originalSlides.length;
    if (count < 2) return;

    const dots = Array.from(root.querySelectorAll('.hero-slide-dot'));
    const prevBtn = document.getElementById('hero-slide-prev');
    const nextBtn = document.getElementById('hero-slide-next');
    const SLIDE_INTERVAL_MS = 4000;
    const TRANSITION_CSS = 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)';
    const mobileMedia = window.matchMedia('(max-width: 640px)');
    const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Build seamless loop clones: [cloneLast, real0, real1, real2, cloneFirst]
    const firstClone = originalSlides[0].cloneNode(true);
    const lastClone = originalSlides[count - 1].cloneNode(true);
    firstClone.dataset.clone = 'true';
    lastClone.dataset.clone = 'true';
    firstClone.setAttribute('aria-hidden', 'true');
    lastClone.setAttribute('aria-hidden', 'true');
    track.insertBefore(lastClone, originalSlides[0]);
    track.appendChild(firstClone);

    const allSlides = Array.from(track.querySelectorAll(':scope > .hero-slide'));
    let virtualIndex = 1; // logical slide 0
    let isAnimating = false;
    let autoTimer = null;
    let wrapFallbackTimer = null;

    const getLogicalIndex = (vIdx) => ((vIdx - 1) % count + count) % count;

    const updateIndicators = (logicalIdx) => {
        dots.forEach((dot, idx) => {
            const active = idx === logicalIdx;
            dot.classList.toggle('is-active', active);
            dot.setAttribute('aria-selected', String(active));
        });
        originalSlides.forEach((slide, idx) => {
            slide.setAttribute('aria-hidden', String(idx !== logicalIdx));
        });
    };

    const setTrackTransform = (pct, animate) => {
        const shouldAnimate = Boolean(animate && !reducedMotionMedia.matches);
        track.style.transition = shouldAnimate ? TRANSITION_CSS : 'none';
        track.style.transform = `translate3d(${pct}%, 0, 0)`;
    };

    const snapIfClone = () => {
        if (wrapFallbackTimer) {
            clearTimeout(wrapFallbackTimer);
            wrapFallbackTimer = null;
        }
        isAnimating = false;
        if (virtualIndex === 0) {
            virtualIndex = count;
            setTrackTransform(-virtualIndex * 100, false);
            void track.offsetHeight;
        } else if (virtualIndex === count + 1) {
            virtualIndex = 1;
            setTrackTransform(-virtualIndex * 100, false);
            void track.offsetHeight;
        }
    };

    const goToVirtual = (targetVirtual, animate = true) => {
        if (targetVirtual < 0) targetVirtual = 0;
        if (targetVirtual > count + 1) targetVirtual = count + 1;

        virtualIndex = targetVirtual;
        const logicalIdx = getLogicalIndex(virtualIndex);
        updateIndicators(logicalIdx);

        if (!animate || reducedMotionMedia.matches) {
            setTrackTransform(-virtualIndex * 100, false);
            snapIfClone();
            return;
        }

        isAnimating = true;
        setTrackTransform(-virtualIndex * 100, true);
        if (wrapFallbackTimer) clearTimeout(wrapFallbackTimer);
        wrapFallbackTimer = setTimeout(snapIfClone, 700);
    };

    const goToLogical = (logicalIdx, animate = true) => {
        const currentLogical = getLogicalIndex(virtualIndex);
        if (currentLogical === logicalIdx && !isAnimating) return;
        // If jumping from last slide (2) to first slide (0), slide seamlessly forward through cloneFirst!
        if (currentLogical === count - 1 && logicalIdx === 0) {
            goToVirtual(count + 1, animate);
            return;
        }
        goToVirtual(logicalIdx + 1, animate);
    };

    track.addEventListener('transitionend', (e) => {
        if (e.target === track && e.propertyName === 'transform') {
            snapIfClone();
        }
    });

    const stopAutoPlay = () => {
        if (autoTimer) {
            clearInterval(autoTimer);
            autoTimer = null;
        }
    };

    const startAutoPlay = () => {
        stopAutoPlay();
        if (!mobileMedia.matches || reducedMotionMedia.matches || document.hidden) return;
        autoTimer = setInterval(() => {
            if (!mobileMedia.matches || reducedMotionMedia.matches || document.hidden) return;
            if (isAnimating) snapIfClone();
            goToVirtual(virtualIndex + 1, true);
        }, SLIDE_INTERVAL_MS);
    };

    const restartAutoPlay = () => {
        startAutoPlay();
    };

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (isAnimating) snapIfClone();
            goToVirtual(virtualIndex - 1, true);
            restartAutoPlay();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            if (isAnimating) snapIfClone();
            goToVirtual(virtualIndex + 1, true);
            restartAutoPlay();
        });
    }

    dots.forEach((dot, idx) => {
        dot.addEventListener('click', () => {
            if (isAnimating) snapIfClone();
            goToLogical(idx, true);
            restartAutoPlay();
        });
    });

    // Touch swipe support with vertical-scroll protection
    let touchActive = false;
    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let axisLocked = null; // 'x' | 'y' | null

    viewport.addEventListener('touchstart', (e) => {
        if (!mobileMedia.matches || e.touches.length !== 1) return;
        if (isAnimating) snapIfClone();
        touchActive = true;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        lastDx = 0;
        axisLocked = null;
        stopAutoPlay();
    }, { passive: true });

    viewport.addEventListener('touchmove', (e) => {
        if (!touchActive || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;

        if (!axisLocked) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            axisLocked = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        }
        if (axisLocked !== 'x') return;

        lastDx = dx;
        const width = viewport.getBoundingClientRect().width || window.innerWidth || 360;
        const dragPct = (dx / width) * 100;
        setTrackTransform(-virtualIndex * 100 + dragPct, false);
    }, { passive: true });

    const finishTouch = () => {
        if (!touchActive) return;
        touchActive = false;
        if (axisLocked === 'x') {
            const width = viewport.getBoundingClientRect().width || window.innerWidth || 360;
            const threshold = Math.min(48, width * 0.14);
            if (lastDx <= -threshold) {
                goToVirtual(virtualIndex + 1, true);
            } else if (lastDx >= threshold) {
                goToVirtual(virtualIndex - 1, true);
            } else {
                goToVirtual(virtualIndex, true);
            }
        }
        axisLocked = null;
        lastDx = 0;
        restartAutoPlay();
    };

    viewport.addEventListener('touchend', finishTouch, { passive: true });
    viewport.addEventListener('touchcancel', finishTouch, { passive: true });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopAutoPlay();
        else startAutoPlay();
    });

    if (typeof mobileMedia.addEventListener === 'function') {
        mobileMedia.addEventListener('change', startAutoPlay);
    }
    if (typeof reducedMotionMedia.addEventListener === 'function') {
        reducedMotionMedia.addEventListener('change', () => {
            if (reducedMotionMedia.matches) stopAutoPlay();
            else startAutoPlay();
        });
    }

    // Initialize stationary at Slide 1 without transition flicker
    setTrackTransform(-virtualIndex * 100, false);
    updateIndicators(0);
    startAutoPlay();

    window.__thriveHeroSlideshow = {
        getState: () => ({
            virtualIndex,
            logicalIndex: getLogicalIndex(virtualIndex),
            slideCount: allSlides.length,
            isAutoPlaying: Boolean(autoTimer),
            intervalMs: SLIDE_INTERVAL_MS
        }),
        next: () => {
            if (isAnimating) snapIfClone();
            goToVirtual(virtualIndex + 1, true);
            restartAutoPlay();
        },
        prev: () => {
            if (isAnimating) snapIfClone();
            goToVirtual(virtualIndex - 1, true);
            restartAutoPlay();
        },
        goToSlide: (idx) => {
            if (isAnimating) snapIfClone();
            goToLogical(idx, true);
            restartAutoPlay();
        }
    };
}

