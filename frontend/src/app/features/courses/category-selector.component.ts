import { Component, EventEmitter, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentCategory } from '../../core/models/qcm.model';

/**
 * Simple category selector used on the document upload page.
 * Emits the selected category to the parent component.
 */
@Component({
  selector: 'app-category-selector',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './category-selector.component.html',
  styleUrls: ['./category-selector.component.scss']
})
export class CategorySelectorComponent {
  /** Available categories */
  readonly categories: DocumentCategory[] = ['COURSE_MATERIAL', 'MCQ_BANK'];

  /** Currently selected category */
  selected = signal<DocumentCategory>('COURSE_MATERIAL');

  @Output() categoryChange = new EventEmitter<DocumentCategory>();

  /** Helper for template to receive the raw event */
  onChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as DocumentCategory;
    this.select(value);
  }

  /** Called when user selects a new category */
  select(cat: DocumentCategory): void {
    this.selected.set(cat);
    this.categoryChange.emit(cat);
  }
}
