let arregloRadiodifusoras = [];
const URL_EMISORAS =
  "https://raw.githubusercontent.com/FranciscoJavier0725/RadiodifusorasData/refs/heads/main/data/Nuevo_Leon.json";

/**
 * Obtiene la lista de radiodifusoras desde un archivo JSON
 * y adapta sus propiedades al formato utilizado por el reproductor.
 *
 * Después de obtener los datos, genera las tarjetas de las emisoras,
 * inicializa el reproductor de audio y configura el modo oscuro.
 *
 * @async
 * @function obtenerRadiodifusoras
 * @returns {Promise<void>} Promesa que finaliza cuando se procesan las emisoras.
 *
 * @throws {Error} Si ocurre un error al obtener los datos de las emisoras.
 */
async function obtenerRadiodifusoras() {
  try {
    const respuesta = await fetch(URL_EMISORAS);

    if (!respuesta.ok) {
      throw new Error("Error al obtener las emisoras");
    }

    const emisoras = await respuesta.json();

    arregloRadiodifusoras = emisoras.map((emisora) => ({
      id: emisora.id,
      nameEstacion: `${emisora.nombre} ${emisora.frecuencia}`,
      audio: emisora.stream,
      img: emisora.logo,
    }));

    generarTarjetas();
    inicializarReproductor();
    inicializarModoOscuro();
  } catch (error) {
    console.error(error);
  }
}

const audio = document.getElementById("emisorasAudio");
let contenidoAudioHtml = "";

const idToggleBlack = document.getElementById("idToggleBlack");
const txtBtnBlack = document.getElementById("txtBtnBlack");
const h3Label = document.querySelectorAll("h3");

const obtenerCofigModoOscuro = localStorage.getItem("Modo oscuro");
let isModoOscuroActivado = obtenerCofigModoOscuro === "activado";

let h3ColorPlaying = "cyan";
let audioActivo = null;

/**
 * Genera dinámicamente el contenido HTML de las tarjetas de las emisoras de radio.
 * Recorre el arreglo de radiodifusoras y construye una tarjeta para cada emisora,
 * incluyendo su nombre, botones de reproducción y recarga, logotipo y reproductor de audio.
 */
function generarTarjetas() {
  arregloRadiodifusoras.forEach((radiodifusora, index) => {
    contenidoAudioHtml += `
    <article id="TarjetaRadio-${radiodifusora.id}" class="tarjetaRadio">
      <div class="encabezadoRadio">
        <h3>${index + 1}.- ${radiodifusora.nameEstacion}</h3>
        <div class="ecualizador">
          <span></span>
          <span></span>
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
      <div class="botonesRadio">
        <span
          id="icono-${radiodifusora.id}"
          class="material-symbols-outlined iconPlay"
          onClick="playPause('${radiodifusora.id}')"
        >
          play_circle
        </span>
        <span
          class="material-symbols-outlined iconReload"
          onClick="reloadRadio('${radiodifusora.id}')"
        >
          Refresh
        </span>
      </div>
      <div class="radioContenido">
        <div class="logoRadio">
          <img src="${radiodifusora.img}" alt="${radiodifusora.nameEstacion}" />
        </div>
        <div class="reproductorMedia">
          <audio id="${radiodifusora.id}" controls preload="none">
            <source src="${radiodifusora.audio}" type="audio/aac" />
          </audio>
        </div>
      </div>
    </article>
    `;
  });

  audio.innerHTML = contenidoAudioHtml;
}

/**
 * Reproduce o pausa el audio de una emisora de radio.
 * Si se reproduce una emisora, pausa automáticamente las demás.
 * También actualiza el icono del reproductor según su estado.
 *
 * @param {string} audioId - Identificador del elemento de audio que se desea controlar.
 * @returns {void}
 */
function playPause(audioId) {
  let audio = document.getElementById(audioId);
  const icono = document.getElementById(`icono-${audioId}`);
  // Pausar todos los demas audios
  document.querySelectorAll("audio").forEach((a) => {
    if (a !== audio) {
      a.pause();
    }
  });

  if (audio.paused) {
    audio.play().catch((err) => {
      console.log(err);
    });
    // Icono de google para pausar audio
    icono.textContent = "pause_circle";
  } else {
    audio.pause();
    icono.textContent = "play_circle";
  }
}

/**
 * Recarga la transmisión de audio de una emisora de radio.
 * Pausa las demás emisoras, restablece la fuente de audio y vuelve a iniciar la reproducción.
 *
 * @param {string} audioId - Identificador del elemento de audio que se desea recargar.
 * @returns {void}
 */
function reloadRadio(audioId) {
  let audio = document.getElementById(audioId);
  // Pausar los demas audios disponibles
  document.querySelectorAll("audio").forEach((a) => {
    if (a !== audio) {
      a.pause();
    }
  });
  let source = audio.querySelector("source");
  let original = source ? source.src : audio.src;

  audio.pause();
  audio.src = original;
  audio.load();

  audio.play().catch((err) => {
    console.log("No se pudo reproducir la estación", err);
  });
}

/**
 * Inicializa los eventos de los reproductores de audio.
 * Sincroniza los iconos y evita que varias emisoras
 * se reproduzcan simultáneamente.
 */
function inicializarReproductor() {
  // Configurar los controles multimedia de Android
  inicializarMediaSession();

  arregloRadiodifusoras.forEach((radiodifusora) => {
    const audio = document.getElementById(radiodifusora.id);
    const icono = document.getElementById(`icono-${radiodifusora.id}`);

    audio.addEventListener("play", () => {
      // Guardar la estación que está reproduciéndose
      audioActivo = audio;

      icono.textContent = "pause_circle";
      // Pausar los demas audios disponibles
      document.querySelectorAll("audio").forEach((a) => {
        if (a !== audio) {
          a.pause();
        }
      });
      actualizarEcualizador(radiodifusora.id, true);

      // Actualizar la información de Android
      actualizarMediaSession(radiodifusora);
    });

    audio.addEventListener("pause", () => {
      icono.textContent = "play_circle";
      actualizarEcualizador(radiodifusora.id, false);

      // Actualizar el estado de reproducción
      if (audioActivo === audio && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "paused";
      }
    });
  });
}

/**
 * Activa o desactiva el modo oscuro de la página.
 * Modifica el fondo del body, el color de los títulos
 * y la apariencia de las tarjetas de las radiodifusoras.
 * @param {boolean} [isActivoModoOscuro=false] - Indica si el modo oscuro está activo.
 */
function modoOscuro(isActivoModoOscuro = false) {
  arregloRadiodifusoras.forEach((radiodifusora) => {
    const idTarjetaRadio = document.getElementById(
      `TarjetaRadio-${radiodifusora.id}`,
    );
    idTarjetaRadio.classList.toggle("tarjetaRadioBlack", isActivoModoOscuro);
  });
  const h3Label = document.querySelectorAll("h3");
  h3Label.forEach((h3) => {
    let colorActual = h3.style.color;
    if (colorActual == h3ColorPlaying) {
      h3.style.color = h3ColorPlaying;
    } else {
      h3.style.color = isActivoModoOscuro ? "white" : "black";
    }
  });
  const bodyColor = document.querySelector("body");
  bodyColor.style.backgroundColor = isActivoModoOscuro ? "black" : "white";
  // Actualizar inmeditamente la variable que guarda el modo oscuro
  isModoOscuroActivado = isActivoModoOscuro;
}

/**
 * Inicializa el interruptor del modo oscuro.
 * Detecta los cambios de estado y ejecuta la función correspondiente.
 */
function inicializarModoOscuro() {
  idToggleBlack.checked = isModoOscuroActivado;
  modoOscuro(isModoOscuroActivado);

  txtBtnBlack.textContent = isModoOscuroActivado
    ? "Desactivar modo oscuro"
    : "Activar modo oscuro";

  document.body.classList.toggle("dark-mode", isModoOscuroActivado);
  idToggleBlack.addEventListener("change", () => {
    const isModoOscuroActivado = idToggleBlack.checked;
    /* En cuanto detecta encendido el switch, agrega el modo oscuro;
     cuando se desactiva, se quita el modo oscuro. */
    document.body.classList.toggle("dark-mode", isModoOscuroActivado);
    localStorage.setItem(
      "Modo oscuro",
      isModoOscuroActivado ? "activado" : "desactivado",
    );
    modoOscuro(isModoOscuroActivado);
    txtBtnBlack.textContent = isModoOscuroActivado
      ? "Desactivar modo oscuro"
      : "Activar modo oscuro";
  });
}

// Establecer el color negro en todos los encabezados h3 al cargar la página.
// Esto evita que los estilos predeterminados de Blogger modifiquen su color.
h3Label.forEach((h3) => {
  h3.style.color = "black";
});

/**
 * Muestra u oculta el ecualizador de una radiodifusora y le cambia el color al titulo,
 * @param {string} id - Identificador de la radiodifusora.
 * @param {boolean} isReproduciendo - Estado de reproducción.
 */
function actualizarEcualizador(id, isReproduciendo) {
  const tarjetaRadio = document.getElementById(`TarjetaRadio-${id}`);

  const ecualizador = tarjetaRadio.querySelector(".ecualizador");

  ecualizador.style.display = isReproduciendo ? "flex" : "none";

  const encabezadoRadio = tarjetaRadio.querySelector("h3");
  encabezadoRadio.style.color = isReproduciendo
    ? h3ColorPlaying
    : isModoOscuroActivado
      ? "white"
      : "black";
}

/**
 * Actualiza la información multimedia de la estación activa.
 * Permite mostrar el nombre y logotipo en la pantalla de bloqueo.
 *
 * @param {Object} radiodifusora - Información de la estación.
 */
function actualizarMediaSession(radiodifusora) {
  if (!("mediaSession" in navigator)) return;

  navigator.mediaSession.metadata = new MediaMetadata({
    title: radiodifusora.nameEstacion,
    artist: "Radio en vivo",
    album: "Radiodifusoras de Nuevo León",
    artwork: [
      {
        src: radiodifusora.img,
      },
    ],
  });

  navigator.mediaSession.playbackState = "playing";
}

/**
 * Configura los controles multimedia del dispositivo.
 * Permite reproducir y pausar desde la pantalla bloqueada.
 */
function inicializarMediaSession() {
  if (!("mediaSession" in navigator)) return;

  navigator.mediaSession.setActionHandler("play", () => {
    if (audioActivo) {
      audioActivo.play().catch((err) => {
        console.log("Error al reanudar la transmisión:", err);
      });
    }
  });

  navigator.mediaSession.setActionHandler("pause", () => {
    if (audioActivo) {
      audioActivo.pause();
    }
  });
}

obtenerRadiodifusoras();
