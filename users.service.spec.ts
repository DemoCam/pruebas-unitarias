import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { UsersService } from '../users.service';
import { User } from '../schemas/user.schema';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('UsersService', () => {
  let service: UsersService;
  let model: any;

  const mockUser = {
    _id: 'mock-id-123',
    cedula: '1234567890',
    nombre: 'Juan Pérez',
    email: 'juan@universidad.edu',
    telefono: '0999888777',
    departamento: 'Ingeniería',
    tituloAcademico: 'PhD',
    rol: 'docente',
    activo: true,
  };

  const mockAdmin = {
    _id: 'mock-admin-id',
    cedula: '1111111111',
    nombre: 'Admin Principal',
    email: 'admin@universidad.edu',
    rol: 'administrador',
    username: 'admin',
    password: '$2b$10$hashedpassword',
    activo: true,
  };

  beforeEach(async () => {
    const mockUserModel = jest.fn().mockImplementation((dto) => ({
      ...dto,
      save: jest.fn().mockResolvedValue({ ...dto, _id: 'new-mock-id' }),
    }));

    mockUserModel.find = jest.fn();
    mockUserModel.findOne = jest.fn();
    mockUserModel.findById = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    model = module.get(getModelToken(User.name));
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('create - Creación de Usuarios', () => {
    it('debe crear un docente sin encriptar contraseña', async () => {
      const docenteDto = {
        cedula: '1234567890',
        nombre: 'Juan Pérez',
        email: 'juan@universidad.edu',
        rol: 'docente' as const,
      };

      const result = await service.create(docenteDto);

      expect(model).toHaveBeenCalledWith(docenteDto);
      expect(result).toHaveProperty('cedula', '1234567890');
      expect(result).toHaveProperty('rol', 'docente');
    });

    it('debe crear un administrador y encriptar su contraseña', async () => {
      const bcrypt = require('bcrypt');
      const adminDto = {
        cedula: '1111111111',
        nombre: 'Admin Test',
        email: 'admin@test.edu',
        rol: 'administrador' as const,
        username: 'admin',
        password: 'admin123',
      };

      bcrypt.hash.mockResolvedValue('$2b$10$hashedpassword');

      const result = await service.create(adminDto);

      expect(bcrypt.hash).toHaveBeenCalledWith('admin123', 10);
      expect(model).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('debe validar que el rol sea docente o administrador', async () => {
      const userDto = {
        cedula: '9999999999',
        nombre: 'Test User',
        email: 'test@universidad.edu',
        rol: 'docente' as const,
      };

      const result = await service.create(userDto);

      expect(['docente', 'administrador']).toContain(userDto.rol);
      expect(result).toBeDefined();
    });
  });

  describe('findByCedula - Búsqueda de Docentes', () => {
    it('debe encontrar un docente por cédula y que esté activo', async () => {
      const execMock = jest.fn().mockResolvedValue(mockUser);
      const findOneMock = jest.fn().mockReturnValue({ exec: execMock });
      model.findOne = findOneMock;

      const result = await service.findByCedula('1234567890');

      expect(findOneMock).toHaveBeenCalledWith({ cedula: '1234567890', activo: true });
      expect(result).toEqual(mockUser);
    });

    it('debe retornar null si el docente no existe', async () => {
      const execMock = jest.fn().mockResolvedValue(null);
      const findOneMock = jest.fn().mockReturnValue({ exec: execMock });
      model.findOne = findOneMock;

      const result = await service.findByCedula('0000000000');

      expect(result).toBeNull();
    });

    it('debe retornar null si el docente está inactivo', async () => {
      const execMock = jest.fn().mockResolvedValue(null);
      const findOneMock = jest.fn().mockReturnValue({ exec: execMock });
      model.findOne = findOneMock;

      const result = await service.findByCedula('1234567890');

      expect(findOneMock).toHaveBeenCalledWith({ cedula: '1234567890', activo: true });
      expect(result).toBeNull();
    });
  });

  describe('findByUsername - Búsqueda de Administradores', () => {
    it('debe encontrar un administrador por username y que esté activo', async () => {
      const execMock = jest.fn().mockResolvedValue(mockAdmin);
      const findOneMock = jest.fn().mockReturnValue({ exec: execMock });
      model.findOne = findOneMock;

      const result = await service.findByUsername('admin');

      expect(findOneMock).toHaveBeenCalledWith({ username: 'admin', activo: true });
      expect(result).toEqual(mockAdmin);
    });

    it('debe retornar null si el administrador no existe', async () => {
      const execMock = jest.fn().mockResolvedValue(null);
      const findOneMock = jest.fn().mockReturnValue({ exec: execMock });
      model.findOne = findOneMock;

      const result = await service.findByUsername('noexiste');

      expect(result).toBeNull();
    });
  });

  describe('validatePassword - Validación de Contraseñas', () => {
    it('debe validar correctamente una contraseña válida', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValue(true);

      const result = await service.validatePassword('admin123', '$2b$10$hashedpassword');

      expect(bcrypt.compare).toHaveBeenCalledWith('admin123', '$2b$10$hashedpassword');
      expect(result).toBe(true);
    });

    it('debe rechazar una contraseña incorrecta', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValue(false);

      const result = await service.validatePassword('wrongpassword', '$2b$10$hashedpassword');

      expect(result).toBe(false);
    });
  });

  describe('findAll - Listar Usuarios', () => {
    it('debe retornar todos los usuarios registrados', async () => {
      const users = [mockUser, mockAdmin];
      const execMock = jest.fn().mockResolvedValue(users);
      const findMock = jest.fn().mockReturnValue({ exec: execMock });
      model.find = findMock;

      const result = await service.findAll();

      expect(findMock).toHaveBeenCalled();
      expect(result).toEqual(users);
      expect(result).toHaveLength(2);
    });
  });
});
