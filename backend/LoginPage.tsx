import React, { useState, FormEvent } from 'react';

const LoginPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Обработка ВХОДА
  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const loginValue = formData.get('username') as string;
    const passwordValue = formData.get('password') as string;
    
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: loginValue, password: passwordValue }) 
      });

      if (!response.ok) {
        const errorData = await response.json();
        alert(errorData.detail || 'Ошибка входа');
        return;
      }

      const data = await response.json();
      localStorage.setItem('token', data.token);
      alert(`Привет, ${data.username}!`);
      // TODO: Добавить редирект (например, navigate('/'))
      
    } catch (error) {
      console.error("Ошибка сети", error);
      alert("Ошибка подключения к серверу");
    } finally {
      setIsLoading(false);
    }
  };

  // Обработка РЕГИСТРАЦИИ
  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const usernameValue = formData.get('username') as string;
    const emailValue = formData.get('email') as string;
    const passwordValue = formData.get('password') as string;

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          username: usernameValue, 
          email: emailValue, 
          password: passwordValue 
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        alert(errorData.detail || 'Ошибка регистрации');
        return;
      }

      const data = await response.json();
      localStorage.setItem('token', data.token);
      alert(`Аккаунт ${data.username} успешно создан!`);
      // TODO: Добавить редирект
      
    } catch (error) {
      console.error("Ошибка сети", error);
      alert("Ошибка подключения к серверу");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section id="auth-screen" className="screen active">
      <div className="auth-container">
        
        {/* Табы переключения */}
        <div className="auth-tabs">
          <button 
            className={`tab-btn ${activeTab === 'login' ? 'active' : ''}`} 
            onClick={() => setActiveTab('login')}
          >
            Вход
          </button>
          <button 
            className={`tab-btn ${activeTab === 'register' ? 'active' : ''}`} 
            onClick={() => setActiveTab('register')}
          >
            Регистрация
          </button>
        </div>

        {/* Форма входа */}
        {activeTab === 'login' && (
          <div className="auth-box" id="login-box">
            <h2>Вход в систему</h2>
            <form id="login-form" onSubmit={handleLogin}>
              <div className="form-group">
                <label htmlFor="login-username">Логин или Email</label>
                <input 
                  type="text" 
                  id="login-username" 
                  name="username" 
                  autoComplete="username" 
                  required 
                  minLength={3} 
                  maxLength={32} 
                  placeholder="Введите логин" 
                />
              </div>
              <div className="form-group">
                <label htmlFor="login-password">Пароль</label>
                <div className="password-wrapper">
                  <input 
                    type={showLoginPassword ? 'text' : 'password'} 
                    id="login-password" 
                    name="password" 
                    autoComplete="current-password" 
                    required 
                    minLength={8} 
                    maxLength={128} 
                    placeholder="Введите пароль" 
                  />
                  <button 
                    type="button" 
                    className="toggle-password" 
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                  >
                    {showLoginPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={isLoading}>
                {isLoading ? 'Загрузка...' : 'Войти'}
              </button>
            </form>
          </div>
        )}

        {/* Форма регистрации */}
        {activeTab === 'register' && (
          <div className="auth-box" id="register-box">
            <h2>Регистрация</h2>
            <form id="register-form" onSubmit={handleRegister}>
              <div className="form-group">
                <label htmlFor="reg-username">Придумайте логин</label>
                <input 
                  type="text" 
                  id="reg-username" 
                  name="username" 
                  autoComplete="username" 
                  required 
                  minLength={3} 
                  maxLength={32} 
                  placeholder="Логин" 
                />
                <small className="helper-text">От 3 до 32 символов</small>
              </div>
              <div className="form-group">
                <label htmlFor="reg-email">Ваш Email</label>
                <input 
                  type="email" 
                  id="reg-email" 
                  name="email" 
                  autoComplete="email" 
                  required 
                  placeholder="Email" 
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-password">Придумайте пароль</label>
                <div className="password-wrapper">
                  <input 
                    type={showRegPassword ? 'text' : 'password'} 
                    id="reg-password" 
                    name="password" 
                    autoComplete="new-password" 
                    required 
                    minLength={8} 
                    maxLength={128} 
                    placeholder="Пароль" 
                  />
                  <button 
                    type="button" 
                    className="toggle-password" 
                    onClick={() => setShowRegPassword(!showRegPassword)}
                  >
                    {showRegPassword ? '🙈' : '👁️'}
                  </button>
                </div>
                <small className="helper-text">Не менее 8 символов</small>
              </div>
              <button type="submit" className="btn btn-success" disabled={isLoading}>
                {isLoading ? 'Создание...' : 'Создать аккаунт'}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};

export default LoginPage;
