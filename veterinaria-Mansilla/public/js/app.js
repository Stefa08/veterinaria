// =====================================================
// Cliente web: consume la API REST con fetch.
// Todas las pantallas se generan a partir de la configuración ENTIDADES.
// =====================================================

const $ = (sel) => document.querySelector(sel);

// ---------- Configuración de las entidades ----------
// campo.tipo: text | email | number | datetime-local | enum (opciones fijas) | select (FK, trae opciones de la API)
const ENTIDADES = {
  turnos: {
    titulo: 'Turnos', singular: 'turno', endpoint: '/api/turnos',
    columnas: [['fecha_hora', 'Fecha y hora'], ['mascota', 'Mascota'], ['veterinario', 'Veterinario'], ['motivo', 'Motivo'], ['estado', 'Estado']],
    campos: [
      { name: 'fecha_hora', label: 'Fecha y hora', tipo: 'datetime-local', required: true },
      { name: 'mascota_id', label: 'Mascota', tipo: 'select', fuente: { endpoint: '/api/mascotas', etiqueta: 'nombre' }, required: true },
      { name: 'veterinario_id', label: 'Veterinario', tipo: 'select', fuente: { endpoint: '/api/veterinarios', etiqueta: 'nombre' }, required: true },
      { name: 'motivo', label: 'Motivo', tipo: 'text', required: true },
      { name: 'estado', label: 'Estado', tipo: 'enum', opciones: ['pendiente', 'atendido', 'cancelado'], required: true, porDefecto: 'pendiente' },
    ],
  },
  mascotas: {
    titulo: 'Mascotas', singular: 'mascota', endpoint: '/api/mascotas',
    columnas: [['nombre', 'Nombre'], ['especie', 'Especie'], ['raza', 'Raza'], ['anio_nacimiento', 'Nacimiento'], ['duenio', 'Dueño']],
    campos: [
      { name: 'nombre', label: 'Nombre', tipo: 'text', required: true },
      { name: 'raza', label: 'Raza', tipo: 'text' },
      { name: 'anio_nacimiento', label: 'Año de nacimiento', tipo: 'number', min: 1980 },
      { name: 'especie_id', label: 'Especie', tipo: 'select', fuente: { endpoint: '/api/especies', etiqueta: 'nombre' }, required: true },
      { name: 'duenio_id', label: 'Dueño', tipo: 'select', fuente: { endpoint: '/api/duenios', etiqueta: 'nombre' }, required: true },
    ],
  },
  duenios: {
    titulo: 'Dueños', singular: 'dueño', endpoint: '/api/duenios',
    columnas: [['nombre', 'Nombre'], ['email', 'Email'], ['telefono', 'Teléfono']],
    campos: [
      { name: 'nombre', label: 'Nombre', tipo: 'text', required: true },
      { name: 'email', label: 'Email', tipo: 'email', required: true },
      { name: 'telefono', label: 'Teléfono', tipo: 'text' },
    ],
  },
  veterinarios: {
    titulo: 'Veterinarios', singular: 'veterinario', endpoint: '/api/veterinarios',
    columnas: [['nombre', 'Nombre'], ['matricula', 'Matrícula'], ['especialidad', 'Especialidad']],
    campos: [
      { name: 'nombre', label: 'Nombre', tipo: 'text', required: true },
      { name: 'matricula', label: 'Matrícula', tipo: 'text', required: true },
      { name: 'especialidad', label: 'Especialidad', tipo: 'text' },
    ],
  },
  especies: {
    titulo: 'Especies', singular: 'especie', endpoint: '/api/especies',
    columnas: [['nombre', 'Nombre']],
    campos: [{ name: 'nombre', label: 'Nombre', tipo: 'text', required: true }],
  },
};

let seccion = 'turnos';
let registros = [];
let editandoId = null; // null = alta, número = edición

// ---------- Utilidades ----------
// Escapa texto antes de insertarlo en HTML (previene XSS)
function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Wrapper de fetch: manda JSON, devuelve {ok, status, data}. Si la sesión expiró (401) vuelve al login.
async function api(url, opciones = {}) {
  const config = { method: 'GET', headers: {}, credentials: 'same-origin', ...opciones };
  if (config.body !== undefined) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(config.body);
  }
  const resp = await fetch(url, config);
  let data = null;
  try { data = await resp.json(); } catch { /* respuesta sin cuerpo */ }
  if (resp.status === 401 && !url.startsWith('/api/auth/')) {
    mostrarAuth('Tu sesión expiró. Volvé a iniciar sesión.');
  }
  return { ok: resp.ok, status: resp.status, data };
}

// Convierte la respuesta de error de la API en un texto legible
function textoError(data) {
  if (!data) return 'Error de conexión con el servidor';
  if (data.errores) return data.errores.join(' · ');
  return data.error || 'Ocurrió un error';
}

function mensaje(el, texto, tipo) {
  el.textContent = texto || '';
  el.className = 'msg' + (tipo ? ' ' + tipo : '');
}

// ---------- Vistas ----------
function mostrarAuth(texto) {
  $('#vista-app').classList.add('hidden');
  $('#vista-auth').classList.remove('hidden');
  mensaje($('#auth-msg'), texto || '', texto ? 'error' : '');
}

function mostrarApp(usuario) {
  $('#vista-auth').classList.add('hidden');
  $('#vista-app').classList.remove('hidden');
  $('#usuario-nombre').textContent = usuario.nombre;
  construirNav();
  irASeccion(seccion);
}

// ---------- Login / registro ----------
$('#tab-login').addEventListener('click', () => cambiarTabAuth(true));
$('#tab-registro').addEventListener('click', () => cambiarTabAuth(false));

function cambiarTabAuth(login) {
  $('#tab-login').classList.toggle('active', login);
  $('#tab-registro').classList.toggle('active', !login);
  $('#form-login').classList.toggle('hidden', !login);
  $('#form-registro').classList.toggle('hidden', login);
  mensaje($('#auth-msg'), '');
}

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await api('/api/auth/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
  if (!r.ok) return mensaje($('#auth-msg'), textoError(r.data), 'error');
  e.target.reset();
  mostrarApp(r.data);
});

$('#form-registro').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await api('/api/auth/register', {
    method: 'POST',
    body: { nombre: f.get('nombre'), email: f.get('email'), password: f.get('password') },
  });
  if (!r.ok) return mensaje($('#auth-msg'), textoError(r.data), 'error');
  e.target.reset();
  cambiarTabAuth(true);
  mensaje($('#auth-msg'), 'Cuenta creada. Ya podés iniciar sesión.', 'ok');
});

$('#btn-logout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  mostrarAuth('');
});

// ---------- Navegación ----------
function construirNav() {
  $('#nav').innerHTML = Object.entries(ENTIDADES)
    .map(([clave, e]) => `<button type="button" data-sec="${clave}">${esc(e.titulo)}</button>`)
    .join('');
}
$('#nav').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-sec]');
  if (btn) irASeccion(btn.dataset.sec);
});

async function irASeccion(clave) {
  seccion = clave;
  const ent = ENTIDADES[clave];
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.sec === clave));
  $('#titulo-seccion').textContent = ent.titulo;
  $('#btn-nuevo').textContent = '+ Nuevo ' + ent.singular;
  mensaje($('#aviso'), '');
  await cargarLista();
}

// ---------- Listado ----------
async function cargarLista() {
  const ent = ENTIDADES[seccion];
  const r = await api(ent.endpoint);
  if (!r.ok) return mensaje($('#aviso'), textoError(r.data), 'error');
  registros = r.data;

  $('#thead').innerHTML = '<tr>' + ent.columnas.map(([, t]) => `<th>${esc(t)}</th>`).join('') + '<th>Acciones</th></tr>';
  $('#tbody').innerHTML = registros.map((fila) => filaHTML(ent, fila)).join('');
  $('#vacio').classList.toggle('hidden', registros.length > 0);
}

function filaHTML(ent, fila) {
  const celdas = ent.columnas.map(([clave]) => {
    if (clave === 'estado') return `<td><span class="badge ${esc(fila.estado)}">${esc(fila.estado)}</span></td>`;
    if (clave === 'fecha_hora') return `<td>${esc(String(fila.fecha_hora).slice(0, 16).replace('T', ' '))}</td>`;
    return `<td>${esc(fila[clave] ?? '—')}</td>`;
  }).join('');

  const acciones =
    `<button class="btn small" data-accion="editar" data-id="${fila.id}">Editar</button>` +
    `<button class="btn small danger" data-accion="eliminar" data-id="${fila.id}">Eliminar</button>`;
  return `<tr>${celdas}<td class="acciones">${acciones}</td></tr>`;
}

$('#tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-accion]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const ent = ENTIDADES[seccion];

  if (btn.dataset.accion === 'editar') return abrirFormulario(registros.find((r) => r.id === id));

  if (btn.dataset.accion === 'eliminar') {
    if (!confirm(`¿Eliminar este ${ent.singular}?`)) return;
    const r = await api(`${ent.endpoint}/${id}`, { method: 'DELETE' });
    mensaje($('#aviso'), r.ok ? 'Registro eliminado' : textoError(r.data), r.ok ? 'ok' : 'error');
    cargarLista();
  }
});

// ---------- Formulario (alta / edición) ----------
$('#btn-nuevo').addEventListener('click', () => abrirFormulario(null));
$('#btn-cancelar').addEventListener('click', () => $('#modal').close());

async function abrirFormulario(fila) {
  const ent = ENTIDADES[seccion];
  editandoId = fila ? fila.id : null;
  $('#modal-titulo').textContent = (fila ? 'Editar ' : 'Nuevo ') + ent.singular;
  mensaje($('#modal-msg'), '');

  // Para los <select> hay que traer las opciones desde la API (tablas relacionadas)
  const opciones = {};
  for (const c of ent.campos.filter((c) => c.tipo === 'select')) {
    const r = await api(c.fuente.endpoint);
    opciones[c.name] = r.ok ? r.data : [];
  }

  $('#campos').innerHTML = ent.campos.map((c) => {
    let valor = fila ? fila[c.name] ?? '' : (c.porDefecto ?? '');
    if (c.tipo === 'datetime-local' && valor) valor = String(valor).slice(0, 16).replace(' ', 'T');
    const req = c.required ? ' required' : '';
    let control;
    if (c.tipo === 'select') {
      const ops = opciones[c.name]
        .map((o) => `<option value="${o.id}"${Number(valor) === o.id ? ' selected' : ''}>${esc(o[c.fuente.etiqueta])}</option>`)
        .join('');
      control = `<select name="${c.name}"${req}><option value="">— Elegí —</option>${ops}</select>`;
    } else if (c.tipo === 'enum') {
      const ops = c.opciones.map((o) => `<option value="${esc(o)}"${valor === o ? ' selected' : ''}>${esc(o)}</option>`).join('');
      control = `<select name="${c.name}"${req}>${ops}</select>`;
    } else {
      const min = c.min !== undefined ? ` min="${c.min}"` : '';
      control = `<input type="${c.tipo}" name="${c.name}" value="${esc(valor)}"${req}${min}>`;
    }
    return `<label>${esc(c.label)}${c.required ? ' *' : ''}${control}</label>`;
  }).join('');

  $('#modal').showModal();
}

$('#form-entidad').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ent = ENTIDADES[seccion];
  const f = new FormData(e.target);

  // Validación en el cliente (la API vuelve a validar igual)
  const body = {};
  let faltantes = [];
  for (const c of ent.campos) {
    const input = e.target.elements[c.name];
    const v = String(f.get(c.name) ?? '').trim();
    input.classList.remove('invalido');
    if (c.required && v === '') { faltantes.push(c.label); input.classList.add('invalido'); }
    body[c.name] = v === '' ? null : (c.tipo === 'number' || c.tipo === 'select' ? Number(v) : c.tipo === 'datetime-local' ? v.replace('T', ' ') : v);
  }
  if (faltantes.length) return mensaje($('#modal-msg'), 'Completá: ' + faltantes.join(', '), 'error');

  const url = editandoId ? `${ent.endpoint}/${editandoId}` : ent.endpoint;
  const r = await api(url, { method: editandoId ? 'PUT' : 'POST', body });
  if (!r.ok) return mensaje($('#modal-msg'), textoError(r.data), 'error');

  $('#modal').close();
  mensaje($('#aviso'), editandoId ? 'Cambios guardados' : 'Registro creado', 'ok');
  cargarLista();
});

// ---------- Arranque: ¿ya hay sesión? ----------
(async function iniciar() {
  const r = await api('/api/auth/me');
  if (r.ok) mostrarApp(r.data);
  else mostrarAuth('');
})();
