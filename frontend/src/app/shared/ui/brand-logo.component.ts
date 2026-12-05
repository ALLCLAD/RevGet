import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand-logo.component.html',
  styleUrl: './brand-logo.component.scss'
})
export class BrandLogoComponent {
  @Input() className = '';
  @Input() layout: 'stacked' | 'inline' | 'badge' = 'stacked';
  @Input() caps = false;
}
