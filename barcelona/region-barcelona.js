// ============ Región Barcelona (ciudad) ============
// Se carga DESPUÉS de app.js (y de montevideo/region-montevideo.js):  <script src="barcelona/region-barcelona.js"></script>
// No modifica app.js: agrega la región, su pestaña y dos ajustes propios de España.
(function () {
  if (typeof REGIONS === 'undefined') return;
  const D = 'barcelona/';

  REGIONS.barcelona = {
    label: 'Barcelona',
    center: [41.395, 2.165], zoom: 13,
    hasCore: true,
    files: [
      'densidad_slimB', 'poder_slimB', 'riesgo_slimB', 'barrios_slimB', 'core_slimB', 'deportivos_slimB',
      'transporte_slimB', 'tren_slimB', 'omnibus_slimB', 'universidades_slimB', 'edusuperior_slimB',
      'zonas_potenciales_slimB', 'barris_bcn_slimB'
    ].map(f => `${D}${f}.geojson.js`),
    vars: {
      densidad: 'DATA_DENSIDAD_B', poder: 'DATA_PODER_B', riesgo: 'DATA_RIESGO_B', barrios: 'DATA_BARRIOS_B',
      core: 'DATA_CORE_B', deportivos: 'DATA_DEPORTIVOS_B', transporte: 'DATA_TRANSPORTE_B',
      tren: 'DATA_TREN_B', omnibus: 'DATA_OMNIBUS_B', universidades: 'DATA_UNIVERSIDADES_B',
      edusuperior: 'DATA_EDUSUPERIOR_B', zonaspotenciales: 'DATA_ZONAS_POTENCIALES_B',
      barriosLimites: 'DATA_BARRIS_BCN_LIMITES'
    }
  };

  // 1) Densidad: las secciones censales de Barcelona son muy densas y de tamaño distinto a los radios argentinos,
  //    así que en Barcelona se colorea por habitantes/km² y no por habitantes del polígono.
  const densidadOriginal = window.densidadColor;
  const densidadUY = d => d >= 60000 ? '#D9483A' : d >= 45000 ? '#E0763A' : d >= 30000 ? '#E0A526' : d >= 15000 ? '#E8D06B' : '#F5EFC9';
  const capaDensidadUY = () => window.DATA_DENSIDAD_B;
  window.densidadColor = function (pob) {
    if (window.currentRegionKeyBCN === 'barcelona' && window.__densFeature) return densidadUY(window.__densFeature.properties.densidad_hab_km2 || 0);
    return densidadOriginal(pob);
  };
  // Leaflet llama style(feature) y app.js pasa solo la población: guardamos el feature actual.
  const geoJSONOriginal = L.geoJSON;
  L.geoJSON = function (data, opts) {
    if (data && data === capaDensidadUY() && opts && typeof opts.style === 'function') {
      const st = opts.style;
      opts = Object.assign({}, opts, { style: f => { window.__densFeature = f; const r = st(f); window.__densFeature = null; return r; } });
    }
    return geoJSONOriginal.call(this, data, opts);
  };

  // 2) Buscador de direcciones: app.js limita la búsqueda a Argentina; en Barcelona, a España.
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = function (url, ...rest) {
    if (typeof url === 'string' && url.includes('nominatim.openstreetmap.org') && window.currentRegionKeyBCN === 'barcelona') {
      url = url.replace('countrycodes=ar', 'countrycodes=es');
    }
    return fetchOriginal(url, ...rest);
  };

  // 3) Pestaña + aviso de metodología
  const tabs = document.querySelectorAll('.region-tab');
  const ultima = tabs[tabs.length - 1];
  if (ultima && !document.querySelector('.region-tab[data-region="barcelona"]')) {
    const tab = ultima.cloneNode(true);
    tab.setAttribute('data-region', 'barcelona');
    tab.classList.remove('active');
    tab.textContent = 'Barcelona';
    ultima.after(tab);
  }

  const aviso = document.createElement('div');
  aviso.id = 'aviso-barcelona';
  aviso.style.cssText = 'display:none; position:absolute; left:12px; bottom:64px; z-index:900; max-width:360px; background:rgba(20,20,20,.92); border:1px solid #444; border-radius:8px; padding:.6rem .75rem; font-size:11px; line-height:1.45; color:#ddd;';
  aviso.innerHTML = `<b style="color:#FF5C33">Barcelona · cómo leer las capas</b><br>
    <b>Densidad:</b> habitantes/km² por sección censal (Padrón 1-1-2026, Ajuntament de Barcelona).<br>
    <b>Poder adquisitivo:</b> renta disponible de los hogares por persona 2023 por sección censal (Idescat + INE). Las clases son relativas a Barcelona: alta = 10 % de secciones con más renta (≥ 36.500 €), media-alta = siguiente 20 % (≥ 28.000 €), media = siguiente 30 % (≥ 23.700 €).<br>
    <b>Zonas potenciales:</b> renta media o mejor + densidad por encima de la mediana de la ciudad. Puntaje = densidad + renta.<br>
    Sin datos todavía: riesgo, competencia, transporte, universidades.
    <span id="aviso-barcelona-cerrar" style="position:absolute; top:4px; right:8px; cursor:pointer; color:#999;">×</span>`;
  (document.getElementById('map-wrap') || document.body).appendChild(aviso);
  aviso.querySelector('#aviso-barcelona-cerrar').addEventListener('click', () => { aviso.style.display = 'none'; aviso.dataset.cerrado = '1'; });

  // Seguimos la región activa mirando qué pestaña quedó marcada.
  // La leyenda de densidad de app.js está en habitantes por radio (Argentina): en Barcelona la cambiamos.
  const legendDens = document.getElementById('legend-densidad');
  const legendUY = [['#D9483A', '≥ 60.000 hab/km²'], ['#E0763A', '45.000 – 60.000'], ['#E0A526', '30.000 – 45.000'], ['#E8D06B', '15.000 – 30.000'], ['#F5EFC9', '< 15.000']]
    .map(([c, l]) => `<div class="legend-row"><span class="legend-swatch" style="background:${c}"></span>${l}</div>`).join('');
  function sync() {
    const activa = document.querySelector('.region-tab.active');
    window.currentRegionKeyBCN = activa ? activa.getAttribute('data-region') : null;
    const enBcn = window.currentRegionKeyBCN === 'barcelona';
    aviso.style.display = (enBcn && !aviso.dataset.cerrado) ? 'block' : 'none';
    if (legendDens) {
      if (enBcn) {
        if (!legendDens.dataset.region) window.__legendDensAR = legendDens.innerHTML;
        legendDens.innerHTML = legendUY; legendDens.dataset.region = 'barcelona';
      } else if (legendDens.dataset.region === 'barcelona') {
        legendDens.innerHTML = window.__legendDensAR || ''; delete legendDens.dataset.region;
      }
    }
  }
  document.querySelectorAll('.region-tab').forEach(t => new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'] }));

  const tabBcn = document.querySelector('.region-tab[data-region="barcelona"]');
  tabBcn.addEventListener('click', () => { window.currentRegionKeyBCN = 'barcelona'; cambiarRegion('barcelona'); });
})();
