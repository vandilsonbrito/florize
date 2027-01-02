/** "rafael@exemplo.com" is "ra•••@exemplo.com": who bought knows it, and nobody else can write to it. */
export const hideEmail = (email: string): string => email.replace(/^(.{1,2}).*@/, '$1•••@');
