import { Component, computed, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';

interface MemberRow {
  id: string;
  fullName: string;
  email: string;
  role: 'USER' | 'ADMIN';
  level: number;
  xp: number;
  joinedAt: string;
}

interface RoleFilter {
  id: string;
  label: string;
}

@Component({
  selector: 'app-admin-members',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-members.component.html',
  styleUrl: './admin-members.component.scss'
})
export class AdminMembersComponent {
  private readonly authService = inject(AuthService);
  private readonly currentUser = this.authService.currentUser;

  searchQuery = '';
  readonly selectedRole = signal<string>('all');

  readonly roleFilters: RoleFilter[] = [
    { id: 'all', label: 'Tous' },
    { id: 'ADMIN', label: 'Admins' },
    { id: 'USER', label: 'Étudiants' }
  ];

  readonly members = computed<MemberRow[]>(() => {
    const user = this.currentUser();
    return [
      {
        id: user?.publicId || '1',
        fullName: user?.fullName || 'Charo Admin',
        email: user?.email || 'charo@revget.com',
        role: (user?.role as 'USER' | 'ADMIN') || 'ADMIN',
        level: user?.currentLevel || 1,
        xp: user?.xpTotal || 0,
        joinedAt: '17 Nov 2026'
      }
    ];
  });

  readonly filteredMembers = computed(() => {
    const q = this.searchQuery.toLowerCase();
    const role = this.selectedRole();
    return this.members().filter(m => {
      const matchSearch = m.fullName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
      const matchRole = role === 'all' || m.role === role;
      return matchSearch && matchRole;
    });
  });
}
