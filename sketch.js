let capture;
let handPose;
let hands = [];
let port;
let connectBtn; // Botón para abrir el puerto serie

// Ángulos de los servos
let angBase = 90;
let angHombro = 90;
let angCodo = 90;
let angPinza = 0;

// Control de la pinza
let modoPinzaActivo = false;
let anularTocadoPrevio = false;

function setup() {
  createCanvas(640, 480);

  // Evitar errores de WebGPU / GPU backend
  if (typeof ml5 !== "undefined" && ml5.setBackend) {
    ml5.setBackend("webgl");
  }

  capture = createCapture(VIDEO);
  capture.size(640, 480);
  capture.hide();

  // Inicializar detector de manos
  if (typeof ml5 !== "undefined") {
    handPose = ml5.handPose(capture, modelReady);
  }

  // Inicialización de WebSerial
  if (typeof createSerial === "function") {
    port = createSerial();
  } else if (typeof p5 !== "undefined" && p5.WebSerial) {
    port = new p5.WebSerial();
  }

  // BOTÓN DE CONEXIÓN FÍSICO
  connectBtn = createButton('🔌 CONECTAR ARDUINO');
  connectBtn.position(20, 500);
  connectBtn.style('font-size', '16px');
  connectBtn.style('padding', '10px 20px');
  connectBtn.style('background-color', '#4CAF50');
  connectBtn.style('color', 'white');
  connectBtn.style('border', 'none');
  connectBtn.style('border-radius', '5px');
  connectBtn.style('cursor', 'pointer');

  connectBtn.mousePressed(abrirPuerto);
}

function abrirPuerto() {
  if (port) {
    console.log("Abriendo selector de puerto...");
    port.open(9600);
  }
}

function modelReady() {
  console.log("Modelo ml5 listo");
  if (handPose) {
    handPose.detectStart(capture, gotHands);
  }
}

function gotHands(results) {
  hands = results;
}

function draw() {
  push();
  translate(width, 0);
  scale(-1, 1);
  image(capture, 0, 0, width, height);
  pop();

  if (hands && hands.length > 0) {
    let hand = hands[0];
    let keypoints = hand.keypoints;

    let gordo = keypoints[4];
    let indice = keypoints[8];
    let corazon = keypoints[12];
    let anular = keypoints[16];
    let centroMano = keypoints[9];

    if (gordo && indice && corazon && anular && centroMano) {
      let gordoX = width - gordo.x;
      let indiceX = width - indice.x;
      let corazonX = width - corazon.x;
      let anularX = width - anular.x;
      let centroX = width - centroMano.x;

      let dIndiceGordo = dist(gordoX, gordo.y, indiceX, indice.y);
      let dCorazonGordo = dist(gordoX, gordo.y, corazonX, corazon.y);
      let dAnularGordo = dist(gordoX, gordo.y, anularX, anular.y);

      let umbralContacto = 40;

      // Interruptor de pinza (Anular + Gordo)
      let anularTocadoAhora = (dAnularGordo < umbralContacto);
      if (anularTocadoAhora && !anularTocadoPrevio) {
        modoPinzaActivo = !modoPinzaActivo;
      }
      anularTocadoPrevio = anularTocadoAhora;

      if (modoPinzaActivo) {
        angPinza = map(dIndiceGordo, 30, 160, 110, 0);
        angPinza = constrain(angPinza, 0, 110);
      } else {
        if (dIndiceGordo < umbralContacto) {
          angBase = map(centroX, 50, width - 50, 0, 180);
          angBase = constrain(angBase, 0, 180);
        }

        if (dCorazonGordo < umbralContacto) {
          angCodo = map(centroX, 50, width - 50, 30, 150);
          angCodo = constrain(angCodo, 30, 150);

          angHombro = map(centroMano.y, 50, height - 50, 165, 15);
          angHombro = constrain(angHombro, 15, 165);
        }
      }

      dibujarHUD();
    }
  }

  enviarAArduino();
}

function dibujarHUD() {
  fill(255);
  textSize(16);
  text("Modo Pinza: " + (modoPinzaActivo ? "ACTIVADO" : "DESACTIVADO"), 20, 30);
  text("Base: " + Math.round(angBase) + "° | Hombro: " + Math.round(angHombro) +
       "° | Codo: " + Math.round(angCodo) + "° | Pinza: " + Math.round(angPinza) + "°", 20, 55);
}

function enviarAArduino() {
  if (port && port.isOpen()) {
    let trama = Math.round(angBase) + "," +
                Math.round(angHombro) + "," +
                Math.round(angCodo) + "," +
                Math.round(angPinza) + "\n";
    port.write(trama);
  }
}