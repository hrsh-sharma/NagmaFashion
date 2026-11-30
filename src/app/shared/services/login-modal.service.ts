import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoginModalService {
  /** Emit to this subject to open the login modal */
  private _open$ = new Subject<void>();
  public open$ = this._open$.asObservable();

  open() {
    this._open$.next();
  }
}
