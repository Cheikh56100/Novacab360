// Suivi AGO 0.2.0 — aucune API externe : l'extension ouvre les sites officiels et lit le DOM visible.
'use strict';
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
