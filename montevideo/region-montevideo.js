// ============ Región Montevideo (+ Ciudad de la Costa) ============
// Se carga DESPUÉS de app.js:  <script src="montevideo/region-montevideo.js"></script>
// No modifica app.js: agrega la región, su pestaña y dos ajustes propios de Uruguay.
(function () {
  if (typeof REGIONS === 'undefined') return;
  const D = 'montevideo/';

  REGIONS.montevideo = {
    label: 'Montevideo',
    center: [-34.885, -56.13], zoom: 12,
    hasCore: true,
    files: [
      'densidad_slimM', 'poder_slimM', 'riesgo_slimM', 'barrios_slimM', 'core_slimM', 'deportivos_slimM',
      'transporte_slimM', 'tren_slimM', 'omnibus_slimM', 'universidades_slimM', 'edusuperior_slimM',
      'zonas_potenciales_slimM', 'barrios_mvd_slimM'
    ].map(f => `${D}${f}.geojson.js`),
    vars: {
      densidad: 'DATA_DENSIDAD_M', poder: 'DATA_PODER_M', riesgo: 'DATA_RIESGO_M', barrios: 'DATA_BARRIOS_M',
      core: 'DATA_CORE_M', deportivos: 'DATA_DEPORTIVOS_M', transporte: 'DATA_TRANSPORTE_M',
      tren: 'DATA_TREN_M', omnibus: 'DATA_OMNIBUS_M', universidades: 'DATA_UNIVERSIDADES_M',
      edusuperior: 'DATA_EDUSUPERIOR_M', zonaspotenciales: 'DATA_ZONAS_POTENCIALES_M',
      barriosLimites: 'DATA_BARRIOS_MVD_LIMITES'
    }
  };

  // 1) Densidad: los segmentos censales uruguayos son más grandes que los radios argentinos,
  //    así que en Montevideo se colorea por habitantes/km² y no por habitantes del polígono.
  const densidadOriginal = window.densidadColor;
  const densidadUY = d => d >= 17000 ? '#D9483A' : d >= 12000 ? '#E0763A' : d >= 9000 ? '#E0A526' : d >= 5000 ? '#E8D06B' : '#F5EFC9';
  const capaDensidadUY = () => window.DATA_DENSIDAD_M;
  window.densidadColor = function (pob) {
    if (window.currentRegionKeyMVD === 'montevideo' && window.__densFeature) return densidadUY(window.__densFeature.properties.densidad_hab_km2 || 0);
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

  // 2) Buscador de direcciones: app.js limita la búsqueda a Argentina; en Montevideo, a Uruguay.
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = function (url, ...rest) {
    if (typeof url === 'string' && url.includes('nominatim.openstreetmap.org') && window.currentRegionKeyMVD === 'montevideo') {
      url = url.replace('countrycodes=ar', 'countrycodes=uy');
    }
    return fetchOriginal(url, ...rest);
  };

  // 3) Pestaña + aviso de metodología
  const tabs = document.querySelectorAll('.region-tab');
  const ultima = tabs[tabs.length - 1];
  if (ultima && !document.querySelector('.region-tab[data-region="montevideo"]')) {
    const tab = ultima.cloneNode(true);
    tab.setAttribute('data-region', 'montevideo');
    tab.classList.remove('active');
    tab.textContent = 'Montevideo';
    ultima.after(tab);
  }

  const aviso = document.createElement('div');
  aviso.id = 'aviso-montevideo';
  aviso.style.cssText = 'display:none; position:absolute; left:12px; bottom:64px; z-index:900; max-width:360px; background:rgba(20,20,20,.92); border:1px solid #444; border-radius:8px; padding:.6rem .75rem; font-size:11px; line-height:1.45; color:#ddd;';
  aviso.innerHTML = `<b style="color:#FF5C33">Montevideo · cómo leer las capas</b><br>
    <b>Densidad:</b> habitantes/km² por segmento censal (INE, Censo 2023).<br>
    <b>Poder adquisitivo y riesgo:</b> estimados con el % de personas con NBI del barrio (INE, Censo 2011). Es un dato por barrio, no por manzana, y mide carencias, no ingresos.<br>
    <b>Zonas potenciales:</b> nivel medio o mejor + densidad en el tercio superior. Puntaje = densidad + nivel del barrio.<br>
    <b>Costa de Canelones:</b> solo densidad (no hay dato socioeconómico publicado por zona).<br>
    Sin datos todavía: competencia, transporte, universidades y asentamientos.
    <span id="aviso-montevideo-cerrar" style="position:absolute; top:4px; right:8px; cursor:pointer; color:#999;">×</span>`;
  (document.getElementById('map-wrap') || document.body).appendChild(aviso);
  aviso.querySelector('#aviso-montevideo-cerrar').addEventListener('click', () => { aviso.style.display = 'none'; aviso.dataset.cerrado = '1'; });

  // Seguimos la región activa mirando qué pestaña quedó marcada.
  // La leyenda de densidad de app.js está en habitantes por radio (Argentina): en Montevideo la cambiamos.
  const legendDens = document.getElementById('legend-densidad');
  const legendUY = [['#D9483A', '≥ 17.000 hab/km²'], ['#E0763A', '12.000 – 17.000'], ['#E0A526', '9.000 – 12.000'], ['#E8D06B', '5.000 – 9.000'], ['#F5EFC9', '< 5.000']]
    .map(([c, l]) => `<div class="legend-row"><span class="legend-swatch" style="background:${c}"></span>${l}</div>`).join('');
  function sync() {
    const activa = document.querySelector('.region-tab.active');
    window.currentRegionKeyMVD = activa ? activa.getAttribute('data-region') : null;
    const enMvd = window.currentRegionKeyMVD === 'montevideo';
    aviso.style.display = (enMvd && !aviso.dataset.cerrado) ? 'block' : 'none';
    if (legendDens) {
      if (enMvd) {
        if (!legendDens.dataset.region) window.__legendDensAR = legendDens.innerHTML;
        legendDens.innerHTML = legendUY; legendDens.dataset.region = 'montevideo';
      } else if (legendDens.dataset.region === 'montevideo') {
        legendDens.innerHTML = window.__legendDensAR || ''; delete legendDens.dataset.region;
      }
    }
  }
  document.querySelectorAll('.region-tab').forEach(t => new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'] }));

  const tabMvd = document.querySelector('.region-tab[data-region="montevideo"]');
  tabMvd.addEventListener('click', () => { window.currentRegionKeyMVD = 'montevideo'; cambiarRegion('montevideo'); });
})();
