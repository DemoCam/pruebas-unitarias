import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockDocente = {
    _id: 'docente-id-123',
    cedula: '1234567890',
    nombre: 'Juan Pérez',
    email: 'juan@universidad.edu',
    telefono: '0999888777',
    departamento: 'Ingeniería',
    rol: 'docente',
    activo: true,
  };

  const mockAdmin = {
    _id: 'admin-id-456',
    cedula: '1111111111',
    nombre: 'Admin Principal',
    email: 'admin@universidad.edu',
    rol: 'administrador',
    username: 'admin',
    password: '$2b$10$hashedpassword',
    activo: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByCedula: jest.fn(),
            findByUsername: jest.fn(),
            validatePassword: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('mock-jwt-token'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('loginDocente - Autenticación sin Contraseña', () => {
    it('debe autenticar un docente solo con cédula válida', async () => {
      jest.spyOn(usersService, 'findByCedula').mockResolvedValue(mockDocente as any);

      const result = await service.loginDocente({ cedula: '1234567890' });

      expect(usersService.findByCedula).toHaveBeenCalledWith('1234567890');
      expect(result).toHaveProperty('access_token', 'mock-jwt-token');
      expect(result).toHaveProperty('user');
      expect(result.user.cedula).toBe('1234567890');
      expect(result.user.rol).toBe('docente');
    });

    it('debe rechazar login si la cédula no está registrada', async () => {
      jest.spyOn(usersService, 'findByCedula').mockResolvedValue(null);

      await expect(
        service.loginDocente({ cedula: '0000000000' }),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.loginDocente({ cedula: '0000000000' }),
      ).rejects.toThrow('Cédula no registrada');
    });

    it('debe rechazar si el usuario existe pero no es docente', async () => {
      const usuarioAdmin = { ...mockAdmin, rol: 'administrador' };
      jest.spyOn(usersService, 'findByCedula').mockResolvedValue(usuarioAdmin as any);

      await expect(
        service.loginDocente({ cedula: '1111111111' }),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.loginDocente({ cedula: '1111111111' }),
      ).rejects.toThrow('Este usuario no es un docente');
    });

    it('debe generar un token JWT válido con los datos del docente', async () => {
      jest.spyOn(usersService, 'findByCedula').mockResolvedValue(mockDocente as any);

      const result = await service.loginDocente({ cedula: '1234567890' });

      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 'docente-id-123',
        cedula: '1234567890',
        nombre: 'Juan Pérez',
        email: 'juan@universidad.edu',
        rol: 'docente',
      });
      expect(result.access_token).toBe('mock-jwt-token');
    });
  });

  describe('loginAdmin - Autenticación con Username y Password', () => {
    it('debe autenticar un administrador con credenciales válidas', async () => {
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(mockAdmin as any);
      jest.spyOn(usersService, 'validatePassword').mockResolvedValue(true);

      const result = await service.loginAdmin({ username: 'admin', password: 'admin123' });

      expect(usersService.findByUsername).toHaveBeenCalledWith('admin');
      expect(usersService.validatePassword).toHaveBeenCalledWith('admin123', '$2b$10$hashedpassword');
      expect(result).toHaveProperty('access_token', 'mock-jwt-token');
      expect(result).toHaveProperty('user');
      expect(result.user.username).toBe('admin');
      expect(result.user.rol).toBe('administrador');
    });

    it('debe rechazar login si el username no existe', async () => {
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(null);

      await expect(
        service.loginAdmin({ username: 'noexiste', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.loginAdmin({ username: 'noexiste', password: 'password' }),
      ).rejects.toThrow('Usuario o contraseña incorrectos');
    });

    it('debe rechazar si el usuario existe pero no es administrador', async () => {
      const usuarioDocente = { ...mockDocente, username: 'juan', password: 'pass' };
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(usuarioDocente as any);

      await expect(
        service.loginAdmin({ username: 'juan', password: 'pass' }),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.loginAdmin({ username: 'juan', password: 'pass' }),
      ).rejects.toThrow('Este usuario no es un administrador');
    });

    it('debe rechazar si la contraseña es incorrecta', async () => {
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(mockAdmin as any);
      jest.spyOn(usersService, 'validatePassword').mockResolvedValue(false);

      await expect(
        service.loginAdmin({ username: 'admin', password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.loginAdmin({ username: 'admin', password: 'wrongpassword' }),
      ).rejects.toThrow('Usuario o contraseña incorrectos');
    });

    it('debe generar un token JWT válido con los datos del administrador', async () => {
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(mockAdmin as any);
      jest.spyOn(usersService, 'validatePassword').mockResolvedValue(true);

      const result = await service.loginAdmin({ username: 'admin', password: 'admin123' });

      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 'admin-id-456',
        username: 'admin',
        nombre: 'Admin Principal',
        email: 'admin@universidad.edu',
        rol: 'administrador',
      });
      expect(result.access_token).toBe('mock-jwt-token');
    });
  });

  describe('Seguridad - Validaciones de Rol', () => {
    it('debe verificar que docentes no puedan usar login de admin', async () => {
      jest.spyOn(usersService, 'findByUsername').mockResolvedValue(mockDocente as any);

      await expect(
        service.loginAdmin({ username: 'juan', password: 'cualquiera' }),
      ).rejects.toThrow('Este usuario no es un administrador');
    });

    it('debe verificar que admins no puedan usar login de docente', async () => {
      jest.spyOn(usersService, 'findByCedula').mockResolvedValue(mockAdmin as any);

      await expect(
        service.loginDocente({ cedula: '1111111111' }),
      ).rejects.toThrow('Este usuario no es un docente');
    });
  });
});
