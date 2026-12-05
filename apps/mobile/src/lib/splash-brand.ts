/**
 * Tokens compartidos entre el splash nativo (app.json) y AppBootScreen.
 * Mantener sincronizado con `expo-splash-screen` en app.json.
 */

/** Fondo base del splash / boot (rgb(3, 8, 22)). */
export const SPLASH_BACKGROUND = "#030816";

/**
 * Ancho del emblema en el splash nativo (dp).
 * Debe coincidir con el tope de LOGO_W en AppBootScreen.
 */
export const SPLASH_IMAGE_WIDTH = 120;

/** Fracción del ancho de pantalla para el emblema in-app. */
export const SPLASH_LOGO_WIDTH_RATIO = 0.28;
