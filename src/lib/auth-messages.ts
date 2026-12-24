export function authErrorMessage(error: { message?: string; code?: string }) {
  const code = error.code ?? "";
  const message = error.message ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return "Correo o contraseña incorrectos.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) {
    return "Confirma tu correo electrónico antes de iniciar sesión.";
  }
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || /rate limit/i.test(message)) {
    return "Demasiados intentos. Espera unos minutos antes de volver a intentarlo.";
  }
  if (code === "weak_password") {
    return "La contraseña no cumple los requisitos de seguridad.";
  }
  if (code === "captcha_failed" || /captcha/i.test(message)) {
    return "No se pudo completar la verificación antibots. Inténtalo de nuevo.";
  }
  if (code === "signup_disabled") {
    return "El registro está deshabilitado temporalmente.";
  }
  if (code === "signup_limit_reached" || /signup_limit_reached/i.test(message)) {
    return "El registro está cerrado: ya se alcanzó el límite de DJs.";
  }
  if (/database error saving new user/i.test(message)) {
    return "No pudimos crear la cuenta. Puede que ya se haya llenado el cupo de DJs; si ya tienes cuenta, inicia sesión.";
  }
  if (code === "email_exists" || code === "user_already_exists" || /already registered/i.test(message)) {
    return "Ya existe una cuenta con ese correo. Inicia sesión.";
  }
  return "No se pudo completar el acceso. Inténtalo de nuevo.";
}
