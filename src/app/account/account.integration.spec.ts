import { getElement } from '../shared/test-utils';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { USER } from '../shared/fixtures';
import { USERNAME_PATTERN, PASSWORD_PATTERN } from '../shared/format';
import { AccountComponent } from './account.component';

describe('Account component rendering (jsdom)', () => {
    it('renders guest, authenticated profile and changed username', () => {
        const f = TestBed.createComponent(AccountComponent);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        expect(getElement<HTMLElement>(root, '#signed-in-panel').hidden).toBe(true);
        f.componentRef.setInput('user', USER);
        f.detectChanges();
        expect(getElement<HTMLElement>(root, '#signed-out-panel').hidden).toBe(true);
        expect(getElement(root, '#profile-username').textContent).toBe(USER.username);
        expect(root.textContent).toContain(USER.uuid);
        f.componentRef.setInput('user', { ...USER, username: 'alice_1' });
        f.detectChanges();
        expect(getElement(root, '#profile-username').textContent).toBe('alice_1');
        f.componentRef.setInput('user', null);
        f.detectChanges();
        expect(getElement<HTMLElement>(root, '#signed-out-panel').hidden).toBe(false);
    });
    it('switches auth tabs and emits valid data only', () => {
        const f = TestBed.createComponent(AccountComponent);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        const auth = vi.fn();
        f.componentInstance.auth.subscribe(auth);
        getElement<HTMLButtonElement>(root, '#register-tab').click();
        f.detectChanges();
        expect(getElement(root, '#auth-heading').textContent?.trim()).toBe('Create an account');
        const u = getElement<HTMLInputElement>(root, '#auth-username'),
            p = getElement<HTMLInputElement>(root, '#auth-password'),
            form = getElement<HTMLFormElement>(root, '#auth-form');
        expect(u.pattern).toBe(USERNAME_PATTERN);
        expect(p.pattern).toBe(PASSWORD_PATTERN);
        u.value = 'bad';
        p.value = 'bad';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        expect(auth).not.toHaveBeenCalled();
        u.value = 'alice_1';
        p.value = 'abcdAB123!@';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        expect(auth).toHaveBeenCalledWith({
            mode: 'register',
            username: 'alice_1',
            password: 'abcdAB123!@',
        });
        getElement<HTMLButtonElement>(root, '#login-tab').click();
        f.detectChanges();
        expect(getElement(root, '#auth-submit').textContent?.trim()).toBe('Log in');
    });
    it('emits profile edits, logout and delete intents', () => {
        const f = TestBed.createComponent(AccountComponent);
        f.componentRef.setInput('user', USER);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        const edit = vi.fn(),
            logout = vi.fn(),
            del = vi.fn();
        f.componentInstance.edit.subscribe(edit);
        f.componentInstance.logout.subscribe(logout);
        f.componentInstance.deleteAccount.subscribe(del);
        getElement<HTMLInputElement>(root, '#new-username').value = 'alice_1';
        getElement(root, '#username-form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(edit).toHaveBeenCalledWith({ username: 'alice_1' });
        getElement<HTMLInputElement>(root, '#new-password').value = 'abcdAB123!@';
        getElement(root, '#password-form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(edit).toHaveBeenCalledWith({ password: 'abcdAB123!@' });
        getElement<HTMLButtonElement>(root, '#logout-button').click();
        getElement<HTMLButtonElement>(root, '#delete-account').click();
        expect(logout).toHaveBeenCalledOnce();
        expect(del).toHaveBeenCalledOnce();
    });
});
