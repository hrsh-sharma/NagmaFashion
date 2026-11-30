import { Injectable } from '@angular/core';
import { Store } from '@ngxs/store';
import { UrlTree, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { GetUserDetails } from './../../shared/action/account.action';
import { AuthService } from './../../shared/services/auth.service';
import { AccountState } from './../../shared/state/account.state';
import { LoginModalService } from './../../shared/services/login-modal.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard {

  constructor(private store: Store,
    private router: Router,
    private authService: AuthService,
    private loginModalService: LoginModalService) {}

  canActivate(route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> {

    this.authService.redirectUrl = state.url;

    if (!this.store.selectSnapshot(s => s.auth && s.auth.access_token)) {
      // Show login popup instead of redirecting to /auth/login
      this.loginModalService.open();
      return of(false);
    }

    // If user already in store and verified, skip the API round-trip entirely
    const cachedUser = this.store.selectSnapshot(AccountState.user);
    if (cachedUser?.email_verified_at) {
      return of(true);
    }

    return this.store.dispatch(new GetUserDetails()).pipe(
      map(() => {
        const user = this.store.selectSnapshot(AccountState.user);
        if (!user?.email_verified_at) {
          return this.router.createUrlTree(['/auth/login'], {
            queryParams: { verified: 'false' }
          });
        }
        return true;
      }),
      catchError(() => {
        this.loginModalService.open();
        return of(false);
      })
    );
  }

  canActivateChild(route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): boolean | UrlTree {
    if (!!this.store.selectSnapshot(state => state.auth && state.auth.access_token)) {
      if(this.router.url.startsWith('/account') || this.router.url == '/checkout' || this.router.url == '/compare')
        this.router.navigate(['/']);
      return false;
    }
    return true;
  }

}
