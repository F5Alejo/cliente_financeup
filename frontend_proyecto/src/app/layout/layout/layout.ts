import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';
import { ToastContainerComponent } from '../../shared/components/toast-container/toast-container';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ToastContainerComponent],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
  // Pie revelado solo del lado del usuario: las pantallas del Admin quedan como estaban.
  host: { '[class.pie-revelado]': '!enAdmin()' },
})
export class LayoutComponent {
  private readonly router = inject(Router);
  readonly enAdmin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/admin')),
    ),
    { initialValue: this.router.url.startsWith('/admin') },
  );
}
