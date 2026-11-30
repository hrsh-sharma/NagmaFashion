import {
  Component, ViewChild, TemplateRef, OnInit, OnDestroy
} from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NgbModal, ModalDismissReasons } from '@ng-bootstrap/ng-bootstrap';
import { Select, Store } from '@ngxs/store';
import { Observable, Subscription } from 'rxjs';
import { Login } from '../../../../action/auth.action';
import { GetCartItems, SyncCart } from '../../../../action/cart.action';
import { Cart, CartAddOrUpdate } from '../../../../interface/cart.interface';
import { Values } from '../../../../interface/setting.interface';
import { AuthService } from '../../../../services/auth.service';
import { LoginModalService } from '../../../../services/login-modal.service';
import { CartState } from '../../../../state/cart.state';
import { SettingState } from '../../../../state/setting.state';

@Component({
  selector: 'app-login-modal',
  templateUrl: './login-modal.component.html',
  styleUrls: ['./login-modal.component.scss']
})
export class LoginModalComponent implements OnInit, OnDestroy {

  @ViewChild('loginModal', { static: false }) loginModal: TemplateRef<any>;

  @Select(CartState.cartItems) cartItem$: Observable<Cart[]>;
  @Select(SettingState.setting) setting$: Observable<Values>;

  public form: FormGroup;
  public showPassword = false;
  public reCaptcha = false;
  public modalOpen = false;
  public closeResult = '';

  private subs = new Subscription();

  constructor(
    private fb: FormBuilder,
    private modalService: NgbModal,
    private store: Store,
    private router: Router,
    private authService: AuthService,
    private loginModalService: LoginModalService
  ) {
    this.form = this.fb.group({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required])
    });
  }

  ngOnInit() {
    // Listen for open requests from the service
    this.subs.add(
      this.loginModalService.open$.subscribe(() => this.openModal())
    );

    // reCaptcha toggle (match page login behaviour)
    this.subs.add(
      this.setting$.subscribe(setting => {
        if (setting?.google_reCaptcha?.status) {
          this.form.setControl('recaptcha', new FormControl(null, Validators.required));
          this.reCaptcha = true;
        } else {
          this.form.removeControl('recaptcha');
          this.reCaptcha = false;
        }
      })
    );
  }

  openModal() {
    this.form.reset();
    this.showPassword = false;
    this.modalOpen = true;
    this.modalService.open(this.loginModal, {
      ariaLabelledBy: 'Login-Modal',
      centered: true,
      windowClass: 'theme-modal login-popup-modal',
      size: 'md',
      backdrop: true,
      keyboard: true
    }).result.then(
      result => { this.closeResult = `Closed with: ${result}`; },
      reason => { this.closeResult = `Dismissed: ${this.getDismissReason(reason)}`; }
    );
  }

  closeModal() {
    this.modalService.dismissAll();
    this.modalOpen = false;
  }

  filterEmailCharacters(event: any) {
    const input = event.target;
    const filtered = input.value.replace(/[^a-zA-Z0-9._\-+@]/g, '');
    if (input.value !== filtered) {
      input.value = filtered;
      this.form.get('email')?.setValue(filtered);
    }
  }

  submit() {
    this.form.markAllAsTouched();
    if (!this.form.valid) return;

    this.store.dispatch(new Login(this.form.value)).subscribe({
      complete: () => {
        // Sync local cart
        let syncItems: CartAddOrUpdate[] = [];
        this.cartItem$.subscribe(items => {
          items.forEach(item => {
            if (item) {
              syncItems.push({
                id: null,
                product: item.product,
                product_id: item.product_id,
                variation: item.variation ?? null,
                variation_id: item.variation_id ?? null,
                quantity: item.quantity
              });
            }
          });
        });

        if (syncItems.length) {
          this.store.dispatch(new SyncCart(syncItems));
        } else {
          this.store.dispatch(new GetCartItems());
        }

        const redirectUrl = this.authService.redirectUrl || '/account/dashboard';
        this.authService.redirectUrl = undefined;
        this.closeModal();
        this.router.navigateByUrl(redirectUrl);
      }
    });
  }

  private getDismissReason(reason: any): string {
    if (reason === ModalDismissReasons.ESC) return 'ESC';
    if (reason === ModalDismissReasons.BACKDROP_CLICK) return 'backdrop';
    return `${reason}`;
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
    if (this.modalOpen) this.modalService.dismissAll();
  }
}
