import { Component, input, output, signal } from '@angular/core';
import type { Login, User, UserPatch } from '../api/models';
import { USERNAME_PATTERN, PASSWORD_PATTERN } from '../shared/format';
export type AuthRequest = Login & { mode: 'login' | 'register' };
@Component({ selector: 'app-account', templateUrl: './account.component.html' })
export class AccountComponent {
    readonly user = input<User | null>(null);
    readonly busy = input(false);
    readonly mode = signal<'login' | 'register'>('login');
    readonly auth = output<AuthRequest>();
    readonly logout = output<void>();
    readonly edit = output<Omit<UserPatch, 'uuid'>>();
    readonly deleteAccount = output<void>();
    readonly usernamePattern = USERNAME_PATTERN;
    readonly passwordPattern = PASSWORD_PATTERN;
    authenticate(username: string, password: string) {
        if (
            new RegExp(USERNAME_PATTERN).test(username) &&
            new RegExp(PASSWORD_PATTERN).test(password)
        )
            this.auth.emit({ mode: this.mode(), username, password });
    }
}
