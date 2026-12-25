/** The items of the team lists, as in `equipe-e-senha/design.md`. */
export interface Member {
  userId: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
  isCurrentUser: boolean;
}

export interface Invitation {
  id: string;
  email: string;
}
