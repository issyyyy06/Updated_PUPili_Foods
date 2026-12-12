/* ==========================================================================
   PUPili Foods — login.js
   Controls Role Selection, Student/Staff/Admin Authentication, Registration,
   and 3-Step Email Verification Password Recovery.
   (Theme management & global ambient glow are handled centrally by core.js)
   ========================================================================== */
(function () {
  'use strict';

  const VIEWS = [
    'view-role-select',
    'view-user-login',
    'view-user-register',
    'view-staff-login',
    'view-admin-login',
    'view-forgot-step1',
    'view-forgot-step2',
    'view-forgot-step3'
  ];

  let activeRecoveryRole = 'USER';
  let activeRecoveryEmail = '';
  let verifiedResetToken = '';
  let resendInterval = null;

  function getApiUrl(endpointFile) {
    if (window.location.protocol.startsWith('http') &&
        (window.location.port === '' || window.location.port === '80' || window.location.port === '443' || window.location.port === '8080' || window.location.port === '3000')) {
      return endpointFile;
    }
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const currentFolder = pathParts.length > 1 ? pathParts[pathParts.length - 2] : 'pupili_foods';
    return `http://localhost/${currentFolder}/${endpointFile}`;
  }

  function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function showToast(message, icon = 'check-circle') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i data-lucide="${icon}"></i><span></span>`;
    toast.querySelector('span').textContent = message;
    container.appendChild(toast);
    refreshIcons();
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all .2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  function clearAlertsAndErrors() {
    document.querySelectorAll('.auth-alert, .auth-field-error').forEach(el => {
      el.hidden = true;
      el.textContent = '';
    });
    document.querySelectorAll('.auth-input').forEach(inp => inp.classList.remove('input-error'));
  }

  function showView(viewId) {
    clearAlertsAndErrors();
    VIEWS.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.hidden = (id !== viewId);
    });
    refreshIcons();
  }

  function setButtonLoading(btn, isLoading, loadingText = 'Processing...') {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.origText = btn.textContent.trim();
      btn.disabled = true;
      btn.innerHTML = `<span class="sis-spinner" aria-hidden="true"></span><span>${loadingText}</span>`;
    } else {
      btn.disabled = false;
      const orig = btn.dataset.origText || 'Submit';
      btn.innerHTML = `<span>${orig}</span>`;
    }
  }

  function showAlert(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function showFieldError(inputId, errorId, message) {
    const inp = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (inp) inp.classList.add('input-error');
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
  }

  function validatePasswordPolicyClient(pw) {
    if (pw.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
      return 'Password must include at least one letter and one number.';
    }
    return null;
  }

  async function postAuthAction(action, payload) {
    const response = await fetch(getApiUrl(`auth_api.php?action=${encodeURIComponent(action)}`), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action }, payload))
    });
    let data = null;
    try {
      data = await response.json();
    } catch (err) {
      throw new Error('Server returned an unexpected response.');
    }
    return { status: response.status, data };
  }

  function finalizeAuthenticatedSession(user, csrfToken) {
    const role = (user.role || 'USER').toUpperCase();
    const email = (user.email || '').toLowerCase().trim();
    const userId = user.userId || (role === 'ADMIN' ? 'u-001' : role === 'STAFF' ? 'u-003' : 'u-002');
    const displayName = user.name || 'PUPian';
    const staffType = role === 'STAFF' ? (user.staffType || 'MODERATOR') : null;
    const assignedStallId = user.assignedStallId || null;

    const sessionPayload = {
      loggedIn: true,
      authenticated: true,
      role: role,
      displayName: displayName,
      name: displayName,
      username: user.username || '',
      email: email,
      userId: userId,
      staffType: staffType,
      assignedStallId: assignedStallId,
      csrfToken: csrfToken || ''
    };

    try {
      localStorage.setItem('pupili_session', JSON.stringify(sessionPayload));
      localStorage.setItem('pupili_account', JSON.stringify(sessionPayload));
      localStorage.setItem('isLoggedIn', 'true');
    } catch (e) {}

    if (window.PUPILI) {
      window.PUPILI.state.preferences.role = role;
      window.PUPILI.state.preferences.displayName = displayName;
      window.PUPILI.state.preferences.email = email;
      window.PUPILI.state.preferences.userId = userId;
      window.PUPILI.state.preferences.staffType = staffType;
      window.PUPILI.state.preferences.assignedStallId = assignedStallId;
      window.PUPILI.saveState();
    }

    showToast(`Signed in as ${displayName} (${role})`, 'check-circle');

    setTimeout(() => {
      if (role === 'ADMIN') {
        window.location.href = 'admin.html';
      } else if (role === 'STAFF' && staffType === 'STALL_OPERATOR') {
        window.location.href = 'stall-operator.html';
      } else if (role === 'STAFF') {
        window.location.href = 'stalls.html';
      } else {
        window.location.href = 'dashboard.html';
      }
    }, 350);
  }

  function startResendCooldown(seconds = 60) {
    const resendBtn = document.getElementById('btn-resend-code');
    if (!resendBtn) return;

    if (resendInterval) clearInterval(resendInterval);
    let remaining = seconds;
    resendBtn.disabled = true;
    resendBtn.innerHTML = `Resend Code (<span id="resend-timer">${remaining}</span>s)`;

    resendInterval = setInterval(() => {
      remaining -= 1;
      const span = document.getElementById('resend-timer');
      if (span) span.textContent = String(remaining);
      if (remaining <= 0) {
        clearInterval(resendInterval);
        resendBtn.disabled = false;
        resendBtn.textContent = 'Resend Code';
      }
    }, 1000);
  }

  function getLoginViewForRole(role) {
    if (role === 'ADMIN') return 'view-admin-login';
    if (role === 'STAFF') return 'view-staff-login';
    return 'view-user-login';
  }

  function roleBadgeLabel(role) {
    if (role === 'ADMIN') return 'Admin';
    if (role === 'STAFF') return 'Staff';
    return 'Students / Users';
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (window.PUPILI && window.PUPILI.theme) {
      window.PUPILI.theme.wireToggle(document.getElementById('theme-toggle-btn'));
    }
    showView('view-role-select');

    document.querySelectorAll('[data-select-role]').forEach(btn => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.selectRole;
        showView(getLoginViewForRole(role));
      });
    });

    document.querySelectorAll('[data-back-to-roles]').forEach(btn => {
      btn.addEventListener('click', () => {
        verifiedResetToken = '';
        showView('view-role-select');
      });
    });

    const btnOpenRegister = document.getElementById('btn-open-register');
    if (btnOpenRegister) {
      btnOpenRegister.addEventListener('click', () => showView('view-user-register'));
    }
    const btnBackUserLogin = document.getElementById('btn-back-user-login');
    if (btnBackUserLogin) {
      btnBackUserLogin.addEventListener('click', () => showView('view-user-login'));
    }

    document.querySelectorAll('[data-toggle-password]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.togglePassword;
        const input = document.getElementById(targetId);
        if (!input) return;
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
        btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        btn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}"></i>`;
        refreshIcons();
      });
    });

    // Student Login
    const userLoginForm = document.getElementById('form-user-login');
    if (userLoginForm) {
      userLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const email = document.getElementById('user-login-email').value.trim().toLowerCase();
        const password = document.getElementById('user-login-password').value;
        const submitBtn = document.getElementById('btn-user-login-submit');

        let valid = true;
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showFieldError('user-login-email', 'err-user-login-email', 'Please enter a valid email address.');
          valid = false;
        }
        if (!password) {
          showFieldError('user-login-password', 'err-user-login-password', 'Please enter your password.');
          valid = false;
        }
        if (!valid) return;

        setButtonLoading(submitBtn, true, 'Signing in...');
        try {
          const { data } = await postAuthAction('login', { role: 'USER', identifier: email, password });
          setButtonLoading(submitBtn, false);

          if (!data || !data.ok) {
            showAlert('user-login-error', (data && data.reason) || 'Invalid email or password.');
            return;
          }
          finalizeAuthenticatedSession(data.user, data.csrfToken);
        } catch (err) {
          setButtonLoading(submitBtn, false);
          showAlert('user-login-error', err.message || 'Unable to connect to authentication server.');
        }
      });
    }

    // Student Registration
    const userRegisterForm = document.getElementById('form-user-register');
    if (userRegisterForm) {
      userRegisterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const fullName = document.getElementById('reg-fullname').value.trim();
        const email = document.getElementById('reg-email').value.trim().toLowerCase();
        const password = document.getElementById('reg-password').value;
        const confirmPassword = document.getElementById('reg-confirm-password').value;
        const submitBtn = document.getElementById('btn-register-submit');

        let valid = true;
        if (fullName.length < 2) {
          showFieldError('reg-fullname', 'err-reg-fullname', 'Please enter your full name.');
          valid = false;
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showFieldError('reg-email', 'err-reg-email', 'Please enter a valid email address.');
          valid = false;
        }
        const pwPolicyErr = validatePasswordPolicyClient(password);
        if (pwPolicyErr) {
          showFieldError('reg-password', 'err-reg-password', pwPolicyErr);
          valid = false;
        }
        if (!confirmPassword || password !== confirmPassword) {
          showFieldError('reg-confirm-password', 'err-reg-confirm', 'Passwords do not match.');
          valid = false;
        }
        if (!valid) return;

        setButtonLoading(submitBtn, true, 'Creating Account...');
        try {
          const { data } = await postAuthAction('register', {
            name: fullName,
            email: email,
            password: password,
            confirmPassword: confirmPassword,
            role: 'USER'
          });

          if (!data || !data.ok) {
            setButtonLoading(submitBtn, false);
            showAlert('user-register-error', (data && data.reason) || 'Registration failed.');
            return;
          }

          userRegisterForm.reset();
          if (data.user && data.authenticated !== false) {
            finalizeAuthenticatedSession(data.user, data.csrfToken);
          } else {
            setButtonLoading(submitBtn, false);
            showView('view-user-login');
            document.getElementById('user-login-email').value = email;
            showAlert('user-login-success', data.message || 'Account created! Please sign in below.');
            showToast('Account registered! Please sign in.', 'check-circle');
          }
        } catch (err) {
          setButtonLoading(submitBtn, false);
          showAlert('user-register-error', err.message || 'Unable to connect to authentication server.');
        }
      });
    }

    // Staff sub-type selector (Moderator vs Stall Operator)
    let selectedStaffSubtype = 'MODERATOR';
    document.querySelectorAll('[data-staff-subtype]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedStaffSubtype = btn.dataset.staffSubtype || 'MODERATOR';
        document.querySelectorAll('[data-staff-subtype]').forEach(b => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        const hint = document.getElementById('staff-subtype-hint');
        if (hint) {
          hint.innerHTML = selectedStaffSubtype === 'STALL_OPERATOR'
            ? '<strong>Stall Operator:</strong> Manage your assigned stall profile, hours, and menu items/prices.'
            : '<strong>Staff Moderator:</strong> Review pending stalls, verify operating hours, and moderate community submissions.';
        }
      });
    });

    // Staff Login
    const staffLoginForm = document.getElementById('form-staff-login');
    if (staffLoginForm) {
      staffLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const username = document.getElementById('staff-login-username').value.trim();
        const password = document.getElementById('staff-login-password').value;
        const submitBtn = document.getElementById('btn-staff-login-submit');
        
        let valid = true;
        if (!username) {
          showFieldError('staff-login-username', 'err-staff-username', 'Please enter your Staff username.');
          valid = false;
        }
        if (!password) {
          showFieldError('staff-login-password', 'err-staff-password', 'Please enter your password.');
          valid = false;
        }
        if (!valid) return;

        setButtonLoading(submitBtn, true, 'Signing in...');
        try {
          const { data } = await postAuthAction('login', { role: 'STAFF', staffType: selectedStaffSubtype, identifier: username, password });
          setButtonLoading(submitBtn, false);

          if (!data || !data.ok) {
            showAlert('staff-login-error', (data && data.reason) || 'Invalid Staff credentials.');
            return;
          }
          finalizeAuthenticatedSession(data.user, data.csrfToken);
        } catch (err) {
          setButtonLoading(submitBtn, false);
          showAlert('staff-login-error', err.message || 'Unable to connect to authentication server.');
        }
      });
    }

    // Admin Login
    const adminLoginForm = document.getElementById('form-admin-login');
    if (adminLoginForm) {
      adminLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const username = document.getElementById('admin-login-username').value.trim();
        const password = document.getElementById('admin-login-password').value;
        const submitBtn = document.getElementById('btn-admin-login-submit');

        let valid = true;
        if (!username) {
          showFieldError('admin-login-username', 'err-admin-username', 'Please enter your Admin username.');
          valid = false;
        }
        if (!password) {
          showFieldError('admin-login-password', 'err-admin-password', 'Please enter your password.');
          valid = false;
        }
        if (!valid) return;

        setButtonLoading(submitBtn, true, 'Signing in...');
        try {
          const { data } = await postAuthAction('login', { role: 'ADMIN', identifier: username, password });
          setButtonLoading(submitBtn, false);

          if (!data || !data.ok) {
            showAlert('admin-login-error', (data && data.reason) || 'Invalid Admin credentials.');
            return;
          }
          finalizeAuthenticatedSession(data.user, data.csrfToken);
        } catch (err) {
          setButtonLoading(submitBtn, false);
          showAlert('admin-login-error', err.message || 'Unable to connect to authentication server.');
        }
      });
    }

    // Forgot Password Triggers
    document.querySelectorAll('[data-open-forgot]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeRecoveryRole = btn.dataset.openForgot || 'USER';
        verifiedResetToken = '';
        const badge = document.getElementById('forgot-role-badge');
        if (badge) badge.textContent = roleBadgeLabel(activeRecoveryRole);
        document.getElementById('forgot-email').value = '';
        showView('view-forgot-step1');
      });
    });

    const backFromForgot1 = document.getElementById('btn-forgot-back-login');
    if (backFromForgot1) {
      backFromForgot1.addEventListener('click', () => showView(getLoginViewForRole(activeRecoveryRole)));
    }
    const backFromForgot2 = document.getElementById('btn-step2-back-login');
    if (backFromForgot2) {
      backFromForgot2.addEventListener('click', () => showView(getLoginViewForRole(activeRecoveryRole)));
    }

    // Step 1: Request Code
    const forgotStep1Form = document.getElementById('form-forgot-step1');
    if (forgotStep1Form) {
      forgotStep1Form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const email = document.getElementById('forgot-email').value.trim().toLowerCase();
        const sendBtn = document.getElementById('btn-send-code');

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showFieldError('forgot-email', 'err-forgot-email', 'Please enter a valid email address.');
          return;
        }

        setButtonLoading(sendBtn, true, 'Sending Code...');
        try {
          const { data } = await postAuthAction('request_reset', { email, role: activeRecoveryRole });
          setButtonLoading(sendBtn, false);

          if (!data || !data.ok) {
            showAlert('forgot-step1-error', (data && data.reason) || 'Failed to send verification code.');
            return;
          }

          activeRecoveryEmail = email;
          const otpBoxes = document.querySelectorAll('.auth-otp-box');
          otpBoxes.forEach(b => { b.value = ''; });

          showView('view-forgot-step2');
          showAlert('forgot-step2-success', data.message || `Verification code sent to ${email}.`);
          startResendCooldown(60);
          if (otpBoxes[0]) otpBoxes[0].focus();
        } catch (err) {
          setButtonLoading(sendBtn, false);
          showAlert('forgot-step1-error', err.message || 'Unable to connect to email verification server.');
        }
      });
    }

    // Step 2: OTP Boxes Navigation
    const otpBoxes = Array.from(document.querySelectorAll('.auth-otp-box'));
    otpBoxes.forEach((box, idx) => {
      box.addEventListener('input', (e) => {
        const digit = e.target.value.replace(/\D/g, '').slice(-1);
        e.target.value = digit;
        if (digit && idx < otpBoxes.length - 1) {
          otpBoxes[idx + 1].focus();
          otpBoxes[idx + 1].select();
        }
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) {
          otpBoxes[idx - 1].value = '';
          otpBoxes[idx - 1].focus();
          e.preventDefault();
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          otpBoxes[idx - 1].focus();
          e.preventDefault();
        } else if (e.key === 'ArrowRight' && idx < otpBoxes.length - 1) {
          otpBoxes[idx + 1].focus();
          e.preventDefault();
        }
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        for (let i = 0; i < otpBoxes.length; i++) {
          otpBoxes[i].value = pasted[i] || '';
        }
        const focusIdx = Math.min(pasted.length, otpBoxes.length - 1);
        otpBoxes[focusIdx].focus();
      });
    });

    const resendBtn = document.getElementById('btn-resend-code');
    if (resendBtn) {
      resendBtn.addEventListener('click', async () => {
        if (resendBtn.disabled || !activeRecoveryEmail) return;
        clearAlertsAndErrors();
        resendBtn.disabled = true;
        resendBtn.textContent = 'Sending...';
        try {
          const { data } = await postAuthAction('request_reset', { email: activeRecoveryEmail, role: activeRecoveryRole });
          if (!data || !data.ok) {
            showAlert('forgot-step2-error', (data && data.reason) || 'Could not resend code.');
            resendBtn.disabled = false;
            resendBtn.textContent = 'Resend Code';
            return;
          }
          otpBoxes.forEach(b => { b.value = ''; });
          showAlert('forgot-step2-success', 'A new 6-digit verification code has been sent.');
          startResendCooldown(60);
          if (otpBoxes[0]) otpBoxes[0].focus();
        } catch (err) {
          showAlert('forgot-step2-error', err.message || 'Failed to resend code.');
          resendBtn.disabled = false;
          resendBtn.textContent = 'Resend Code';
        }
      });
    }

    const forgotStep2Form = document.getElementById('form-forgot-step2');
    if (forgotStep2Form) {
      forgotStep2Form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        const code = otpBoxes.map(b => b.value.trim()).join('');
        const verifyBtn = document.getElementById('btn-verify-code');

        if (code.length !== 6 || /\D/.test(code)) {
          showAlert('forgot-step2-error', 'Please enter all 6 digits of your verification code.');
          return;
        }

        setButtonLoading(verifyBtn, true, 'Verifying...');
        try {
          const { data } = await postAuthAction('verify_code', { email: activeRecoveryEmail, role: activeRecoveryRole, code });
          setButtonLoading(verifyBtn, false);

          if (!data || !data.ok || !data.resetToken) {
            showAlert('forgot-step2-error', (data && data.reason) || 'Invalid or expired verification code.');
            return;
          }

          verifiedResetToken = data.resetToken;
          document.getElementById('reset-new-password').value = '';
          document.getElementById('reset-confirm-password').value = '';
          showView('view-forgot-step3');
          showAlert('forgot-step3-success', 'Code verified! Please set your new password.');
        } catch (err) {
          setButtonLoading(verifyBtn, false);
          showAlert('forgot-step2-error', err.message || 'Verification failed.');
        }
      });
    }

    // Step 3: Change Password
    const forgotStep3Form = document.getElementById('form-forgot-step3');
    if (forgotStep3Form) {
      forgotStep3Form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAlertsAndErrors();

        if (!verifiedResetToken || !activeRecoveryEmail) {
          showAlert('forgot-step3-error', 'Unauthorized access. Please verify your code first.');
          return;
        }

        const newPassword = document.getElementById('reset-new-password').value;
        const confirmPassword = document.getElementById('reset-confirm-password').value;
        const submitBtn = document.getElementById('btn-reset-password-submit');

        let valid = true;
        const policyErr = validatePasswordPolicyClient(newPassword);
        if (policyErr) {
          showFieldError('reset-new-password', 'err-reset-new-password', policyErr);
          valid = false;
        }
        if (!confirmPassword || newPassword !== confirmPassword) {
          showFieldError('reset-confirm-password', 'err-reset-confirm-password', 'Passwords do not match.');
          valid = false;
        }
        if (!valid) return;

        setButtonLoading(submitBtn, true, 'Updating Password...');
        try {
          const { data } = await postAuthAction('reset_password', {
            email: activeRecoveryEmail,
            role: activeRecoveryRole,
            resetToken: verifiedResetToken,
            newPassword,
            confirmPassword
          });
          setButtonLoading(submitBtn, false);

          if (!data || !data.ok) {
            showAlert('forgot-step3-error', (data && data.reason) || 'Failed to update password.');
            return;
          }

          verifiedResetToken = '';
          const targetLoginView = getLoginViewForRole(activeRecoveryRole);
          showView(targetLoginView);

          const successAlertId =
            activeRecoveryRole === 'ADMIN' ? 'admin-login-success' :
            activeRecoveryRole === 'STAFF' ? 'staff-login-success' : 'user-login-success';

          showAlert(successAlertId, data.message || 'Password updated successfully! Please sign in.');
          showToast('Password updated! Please sign in.', 'check-circle');
        } catch (err) {
          setButtonLoading(submitBtn, false);
          showAlert('forgot-step3-error', err.message || 'Password update failed.');
        }
      });
    }

    const legalModal = document.getElementById('legal-modal');
    document.querySelectorAll('[data-legal-modal]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        if (legalModal) legalModal.hidden = false;
      });
    });
    const closeLegalBtn = document.getElementById('btn-close-legal');
    if (closeLegalBtn) {
      closeLegalBtn.addEventListener('click', () => {
        if (legalModal) legalModal.hidden = true;
      });
    }
  });
})();