export const PASSWORD_MIN_LENGTH = 8;

/** Rules a secure password must meet; returns the ones still missing. */
export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) problems.push("Use pelo menos 8 caracteres.");
  if (!/\p{L}/u.test(password)) problems.push("Inclua pelo menos uma letra.");
  if (!/\d/.test(password)) problems.push("Inclua pelo menos um número.");
  return problems;
}

/** Message for a sign-up or password-change error returned by the auth service. */
export function authErrorMessage(error: { message: string; code?: string | undefined }): string {
  const text = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (text.includes("weak") || text.includes("pwned") || text.includes("leaked"))
    return "Essa senha é fraca ou já apareceu em vazamentos conhecidos. Escolha outra.";
  if (text.includes("invalid login") || text.includes("invalid_credentials"))
    return "E-mail ou senha incorretos.";
  if (text.includes("not confirmed"))
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (text.includes("rate limit") || text.includes("security purposes"))
    return "Muitas tentativas seguidas. Aguarde um pouco e tente de novo.";
  if (text.includes("same_password") || text.includes("different from the old"))
    return "A nova senha precisa ser diferente da anterior.";
  if (text.includes("invalid") && text.includes("email")) return "Informe um e-mail válido.";
  return "Não foi possível concluir. Tente de novo.";
}
