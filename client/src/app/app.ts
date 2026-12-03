import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import {
  SbbButton,
  SbbSecondaryButton,
  SbbSecondaryButtonLink,
} from '@sbb-esta/lyne-angular/button';
import { SbbCard } from '@sbb-esta/lyne-angular/card';
import { SbbCheckbox } from '@sbb-esta/lyne-angular/checkbox';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';

@Component({
  imports: [
    FormsModule,
    RouterOutlet,
    SbbButton,
    SbbSecondaryButton,
    SbbSecondaryButtonLink,
    SbbCard,
    SbbCheckbox,
    SbbFormField,
  ],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly name = signal('');
  protected readonly enthusiastic = signal(false);
  protected readonly clicks = signal(0);
  protected readonly greeting = computed(
    () => `Hello, ${this.name().trim() || 'Lyne'}${this.enthusiastic() ? '!' : '.'}`,
  );

  protected countClick(): void {
    this.clicks.update((clicks) => clicks + 1);
  }
}
