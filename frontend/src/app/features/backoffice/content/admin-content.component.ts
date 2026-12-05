import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface ContentItem {
  id: string;
  title: string;
  type: string;
  kind: 'pdf' | 'sprint' | 'exam';
  questionsCount: number;
  createdAt: string;
  status: 'Indexé' | 'En attente' | 'Archivé';
}

interface TabOption {
  id: string;
  label: string;
}

@Component({
  selector: 'app-admin-content',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-content.component.html',
  styleUrl: './admin-content.component.scss'
})
export class AdminContentComponent {
  searchQuery = '';
  readonly selectedTab = signal<string>('all');

  readonly tabs: TabOption[] = [
    { id: 'all', label: 'Tous' },
    { id: 'pdf', label: 'Cours PDF' },
    { id: 'qcm', label: 'QCM Sprint' },
    { id: 'exam', label: 'Examens Blancs' }
  ];

  readonly items = signal<ContentItem[]>([
    {
      id: '1',
      title: 'Introduction au Génie Logiciel - Cours 2026',
      type: 'Cours PDF',
      kind: 'pdf',
      questionsCount: 25,
      createdAt: '17 Nov 2026',
      status: 'Indexé'
    },
    {
      id: '2',
      title: 'Architecture Microservices & Spring Boot',
      type: 'QCM Sprint',
      kind: 'sprint',
      questionsCount: 15,
      createdAt: '16 Nov 2026',
      status: 'Indexé'
    }
  ]);

  readonly filteredItems = computed(() => {
    const q = this.searchQuery.toLowerCase();
    const tab = this.selectedTab();
    return this.items().filter(item => {
      const matchSearch = item.title.toLowerCase().includes(q) || item.type.toLowerCase().includes(q);
      const matchTab = tab === 'all'
        || (tab === 'pdf' && item.kind === 'pdf')
        || (tab === 'qcm' && item.kind === 'sprint')
        || (tab === 'exam' && item.kind === 'exam');
      return matchSearch && matchTab;
    });
  });
}
