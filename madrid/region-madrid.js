// ============ Región Madrid (municipio) ============
// Se carga DESPUÉS de app.js (y de las otras regiones):  <script src="madrid/region-madrid.js"></script>
// No modifica app.js: agrega la región, su pestaña y dos ajustes propios de España.
(function () {
  if (typeof REGIONS === 'undefined') return;
  const D = 'madrid/';

  REGIONS.madrid = {
    label: 'Madrid',
    center: [40.425, -3.69], zoom: 12,
    hasCore: true,
    files: [
      'densidad_slimMD', 'poder_slimMD', 'riesgo_slimMD', 'barrios_slimMD', 'core_slimMD', 'deportivos_slimMD',
      'transporte_slimMD', 'tren_slimMD', 'omnibus_slimMD', 'universidades_slimMD', 'edusuperior_slimMD',
      'zonas_potenciales_slimMD', 'distritos_mad_slimMD'
    ].map(f => `${D}${f}.geojson.js`),
    vars: {
      densidad: 'DATA_DENSIDAD_MD', poder: 'DATA_PODER_MD', riesgo: 'DATA_RIESGO_MD', barrios: 'DATA_BARRIOS_MD',
      core: 'DATA_CORE_MD', deportivos: 'DATA_DEPORTIVOS_MD', transporte: 'DATA_TRANSPORTE_MD',
      tren: 'DATA_TREN_MD', omnibus: 'DATA_OMNIBUS_MD', universidades: 'DATA_UNIVERSIDADES_MD',
      edusuperior: 'DATA_EDUSUPERIOR_MD', zonaspotenciales: 'DATA_ZONAS_POTENCIALES_MD',
      barriosLimites: 'DATA_DISTRITOS_MAD_LIMITES'
    }
  };

  // 1) Densidad: las secciones censales de Madrid son muy densas y de tamaño distinto a los radios argentinos,
  //    así que en Madrid se colorea por habitantes/km² y no por habitantes del polígono.
  const densidadOriginal = window.densidadColor;
  const densidadUY = d => d >= 50000 ? '#D9483A' : d >= 35000 ? '#E0763A' : d >= 20000 ? '#E0A526' : d >= 8000 ? '#E8D06B' : '#F5EFC9';
  const capaDensidadUY = () => window.DATA_DENSIDAD_MD;
  window.densidadColor = function (pob) {
    if (window.currentRegionKeyMAD === 'madrid' && window.__densFeature) return densidadUY(window.__densFeature.properties.densidad_hab_km2 || 0);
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

  // 2) Buscador de direcciones: app.js limita la búsqueda a Argentina; en Madrid, a España.
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = function (url, ...rest) {
    if (typeof url === 'string' && url.includes('nominatim.openstreetmap.org') && window.currentRegionKeyMAD === 'madrid') {
      url = url.replace('countrycodes=ar', 'countrycodes=es');
    }
    return fetchOriginal(url, ...rest);
  };

  // 3) Pestaña + aviso de metodología
  const tabs = document.querySelectorAll('.region-tab');
  const ultima = tabs[tabs.length - 1];
  if (ultima && !document.querySelector('.region-tab[data-region="madrid"]')) {
    const tab = ultima.cloneNode(true);
    tab.setAttribute('data-region', 'madrid');
    tab.classList.remove('active');
    tab.textContent = 'Madrid';
    ultima.after(tab);
  }

  const aviso = document.createElement('div');
  aviso.id = 'aviso-madrid';
  aviso.style.cssText = 'display:none; position:absolute; left:12px; bottom:64px; z-index:900; max-width:360px; background:rgba(20,20,20,.92); border:1px solid #444; border-radius:8px; padding:.6rem .75rem; font-size:11px; line-height:1.45; color:#ddd;';
  aviso.innerHTML = `<b style="color:#FF5C33">Madrid · cómo leer las capas</b><br>
    <b>Densidad:</b> habitantes/km² por sección censal (INE, población 2024).<br>
    <b>Poder adquisitivo:</b> renta neta media por persona 2024 por sección censal (INE, Atlas de Distribución de Renta de los Hogares). Clases relativas a Madrid: alta = 10 % de secciones con más renta (≥ 32.100 €), media-alta = siguiente 20 % (≥ 24.100 €), media = siguiente 30 % (≥ 16.800 €).<br>
    <b>Zonas potenciales:</b> renta media o mejor + densidad por encima de la mediana de la ciudad. Puntaje = densidad + renta.<br>
    <b>Contorno de barrios:</b> muestra los 21 distritos.<br>
    Sin datos todavía: riesgo, competencia, transporte, universidades.
    <span id="aviso-madrid-cerrar" style="position:absolute; top:4px; right:8px; cursor:pointer; color:#999;">×</span>`;
  (document.getElementById('map-wrap') || document.body).appendChild(aviso);
  aviso.querySelector('#aviso-madrid-cerrar').addEventListener('click', () => { aviso.style.display = 'none'; aviso.dataset.cerrado = '1'; });

  // Seguimos la región activa mirando qué pestaña quedó marcada.
  // La leyenda de densidad de app.js está en habitantes por radio (Argentina): en Madrid la cambiamos.
  const legendDens = document.getElementById('legend-densidad');
  const legendUY = [['#D9483A', '≥ 50.000 hab/km²'], ['#E0763A', '35.000 – 50.000'], ['#E0A526', '20.000 – 35.000'], ['#E8D06B', '8.000 – 20.000'], ['#F5EFC9', '< 8.000']]
    .map(([c, l]) => `<div class="legend-row"><span class="legend-swatch" style="background:${c}"></span>${l}</div>`).join('');
  function sync() {
    const activa = document.querySelector('.region-tab.active');
    window.currentRegionKeyMAD = activa ? activa.getAttribute('data-region') : null;
    const enMad = window.currentRegionKeyMAD === 'madrid';
    aviso.style.display = (enMad && !aviso.dataset.cerrado) ? 'block' : 'none';
    if (legendDens) {
      if (enMad) {
        if (!legendDens.dataset.region) window.__legendDensAR = legendDens.innerHTML;
        legendDens.innerHTML = legendUY; legendDens.dataset.region = 'madrid';
      } else if (legendDens.dataset.region === 'madrid') {
        legendDens.innerHTML = window.__legendDensAR || ''; delete legendDens.dataset.region;
      }
    }
  }
  document.querySelectorAll('.region-tab').forEach(t => new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'] }));

  const tabMad = document.querySelector('.region-tab[data-region="madrid"]');
  tabMad.addEventListener('click', () => { window.currentRegionKeyMAD = 'madrid'; cambiarRegion('madrid'); });
})();
