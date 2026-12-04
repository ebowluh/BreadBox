import { appState } from '../core/state.js';
import { CONNECTOR_LABELS, getCableOptionsForPortKind } from '../cables/cableCatalog.js';
import { isAntennaPart } from './directPlugSnap.js';

export function createPortPopupMenu({ startCablePickDest, startPlugPick3D, plugPartIntoTargetPort }) {
  const { container, actions } = appState;

  const portCablePopup = document.getElementById('portCablePopup');
  const portCablePopupTitle = document.getElementById('portCablePopupTitle');
  const portCablePopupBadge = document.getElementById('portCablePopupBadge');
  const portCablePopupList = document.getElementById('portCablePopupList');

  function refreshPortVisuals() {
    if (appState.pendingPlugDraft) {
      const srcPort = appState.pendingPlugDraft.sourcePortId || 'usb_plug';
      const activeKey = `${appState.pendingPlugDraft.partId}::${srcPort}`;
      appState.placedParts.forEach((p) =>
        p.setPortsHighlightMode('pickDest', {
          activePortKey: activeKey,
          requiredKind: appState.pendingPlugDraft.targetKind,
        })
      );
    } else if (appState.pendingCableDraft) {
      const activeKey = `${appState.pendingCableDraft.fromPartId}::${appState.pendingCableDraft.fromPortId}`;
      appState.placedParts.forEach((p) =>
        p.setPortsHighlightMode('pickDest', {
          activePortKey: activeKey,
          requiredKind: appState.pendingCableDraft.toKind,
        })
      );
    } else if (appState.popupSource) {
      const activeKey = `${appState.popupSource.partId}::${appState.popupSource.portId}`;
      appState.placedParts.forEach((p) => p.setPortsHighlightMode('idle', { activePortKey: activeKey }));
    } else {
      appState.placedParts.forEach((p) => p.setPortsHighlightMode('idle'));
    }
  }

  function closePortPopup() {
    appState.popupSource = null;
    portCablePopup.classList.add('hidden');
    refreshPortVisuals();
  }

  function addDirectOptionBtn(label, dotColor, onClick) {
    const btn = document.createElement('button');
    btn.className = 'port-popup-opt';
    btn.style.borderColor = '#22c55e';
    btn.style.background = 'rgba(34, 197, 94, 0.14)';
    btn.innerHTML = `<span class="port-popup-dot" style="background:${dotColor};"></span><span>${label}</span>`;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      onClick();
    });
    portCablePopupList.appendChild(btn);
  }

  function openPortPopup(partId, portId, portLabel, portKind, clientX, clientY) {
    actions.cancelCablePick();
    actions.cancelPlugPick();
    appState.popupSource = { partId, portId, portLabel, portKind };
    refreshPortVisuals();

    const shortTitle = portLabel.includes(':') ? portLabel.split(':').slice(1).join(':').trim() : portLabel;
    portCablePopupTitle.textContent = shortTitle;
    portCablePopupBadge.textContent = CONNECTOR_LABELS[portKind] || 'Port';
    portCablePopupList.innerHTML = '';

    const clickedPart = appState.partsById.get(partId);
    const isDonglePlugPort =
      clickedPart && (clickedPart.type === 'dongle' || clickedPart.type === 'alfa') && portId === 'usb_plug';
    const isAntennaBasePort = isAntennaPart(clickedPart) && portId === 'sma_base';
    const isNrf24HeaderPort = clickedPart && clickedPart.type === 'nrf24' && portId === 'nrf_header_2x4';

    let addedDirectOptions = false;

    if (isDonglePlugPort) {
      addDirectOptionBtn('Plug Into USB-C Port (No Wire)', '#38bdf8', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('usbc', clickedPart);
      });
      addDirectOptionBtn('Plug Into USB-A Port (No Wire)', '#3b82f6', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('usba', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'usbc' || portKind === 'usba') {
      const pluggables = appState.placedParts.filter(
        (p) => p.id !== partId && (p.type === 'dongle' || p.type === 'alfa')
      );
      pluggables.forEach((dp) => {
        addDirectOptionBtn(`Plug "${dp.name}" Here (No Wire)`, '#22c55e', () => {
          closePortPopup();
          plugPartIntoTargetPort(dp, clickedPart, portId, portKind);
          actions.selectPart(dp);
        });
        addedDirectOptions = true;
      });
    } else if (isAntennaBasePort) {
      addDirectOptionBtn('Screw Onto SMA Port (No Wire)', '#facc15', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('sma', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'sma') {
      const antennas = appState.placedParts.filter((p) => p.id !== partId && isAntennaPart(p));
      antennas.forEach((ant) => {
        addDirectOptionBtn(`Screw "${ant.name}" Here (No Wire)`, '#facc15', () => {
          closePortPopup();
          plugPartIntoTargetPort(ant, clickedPart, portId, 'sma');
          actions.selectPart(ant);
        });
        addedDirectOptions = true;
      });
    } else if (isNrf24HeaderPort) {
      addDirectOptionBtn('Plug Into nRF24 Socket (No Wire)', '#38bdf8', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('header_2x4', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'header_2x4') {
      const nrfs = appState.placedParts.filter((p) => p.id !== partId && p.type === 'nrf24');
      nrfs.forEach((nrf) => {
        addDirectOptionBtn(`Seat "${nrf.name}" Into Socket (No Wire)`, '#38bdf8', () => {
          closePortPopup();
          plugPartIntoTargetPort(nrf, clickedPart, portId, 'header_2x4');
          actions.selectPart(nrf);
        });
        addedDirectOptions = true;
      });
    }

    if (addedDirectOptions) {
      const divider = document.createElement('div');
      divider.className = 'port-popup-sub';
      divider.style.marginTop = '5px';
      divider.style.marginBottom = '2px';
      divider.textContent = 'Or connect with a cable:';
      portCablePopupList.appendChild(divider);
    }

    const options = getCableOptionsForPortKind(portKind);
    if (options.length === 0 && !addedDirectOptions) {
      portCablePopupList.innerHTML = '<div class="empty-msg">No matching cables for this port.</div>';
    } else {
      options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = 'port-popup-opt';
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        const dotHtml = opt.isSplitter4
          ? `<span class="port-popup-dot" style="background:linear-gradient(135deg,#ef4444 25%,#facc15 50%,#22c55e 75%,#181a1f 100%);"></span>`
          : `<span class="port-popup-dot" style="background:${hex};"></span>`;
        btn.innerHTML = `${dotHtml}<span>${opt.label}</span>`;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          startCablePickDest(opt);
        });
        portCablePopupList.appendChild(btn);
      });
    }

    const wrapRect = container.getBoundingClientRect();
    portCablePopup.classList.remove('hidden');
    const popW = portCablePopup.offsetWidth || 235;
    const popH = portCablePopup.offsetHeight || 160;
    let left = clientX - wrapRect.left + 14;
    let top = clientY - wrapRect.top - 18;
    left = Math.max(10, Math.min(left, wrapRect.width - popW - 10));
    top = Math.max(10, Math.min(top, wrapRect.height - popH - 52));
    portCablePopup.style.left = `${left}px`;
    portCablePopup.style.top = `${top}px`;
  }

  document.getElementById('btnClosePortPopup').addEventListener('click', (e) => {
    e.stopPropagation();
    closePortPopup();
  });
  portCablePopup.addEventListener('pointerdown', (e) => e.stopPropagation());
  portCablePopup.addEventListener('pointerup', (e) => e.stopPropagation());

  return { refreshPortVisuals, closePortPopup, openPortPopup };
}