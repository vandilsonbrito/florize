/** "rafael@exemplo.com" is "ra•••@exemplo.com". At least one letter is always hidden. */
export const hideEmail = (email: string): string => email.replace(/^(.{0,2}).+@/, '$1•••@');
