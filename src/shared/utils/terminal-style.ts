import kleur from 'kleur';

export const style = {
  info: (text: string) => kleur.cyan(text),
  success: (text: string) => kleur.green(text),
  warn: (text: string) => kleur.yellow(text),
  error: (text: string) => kleur.red(text),
  dim: (text: string) => kleur.dim(text)
};
