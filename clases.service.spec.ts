import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ClasesService } from '../clases.service';
import { Clase } from '../clase.schema';
import { Model } from 'mongoose';

describe('ClasesService', () => {
  let service: ClasesService;
  let model: Model<Clase>;

  const mockClaseModel = {
    find: jest.fn(),
    findOneAndUpdate: jest.fn(),
    save: jest.fn(),
    exec: jest.fn(),
  };

  const mockClase = {
    idClase: 'clase-001',
    idDocente: 'docente-123',
    materia: 'Matemáticas',
    fecha: new Date('2025-11-14'),
    horaInicio: '08:00',
    horaFin: '10:00',
    asistenciaRegistrada: false,
    observaciones: 'Clase normal',
  };

  beforeEach(async () => {
    const mockClaseModelConstructor = jest.fn().mockImplementation((dto) => ({
      ...dto,
      save: jest.fn().mockResolvedValue({ ...dto, _id: 'mock-id' }),
    }));

    mockClaseModelConstructor.find = jest.fn();
    mockClaseModelConstructor.findOneAndUpdate = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClasesService,
        {
          provide: getModelToken(Clase.name),
          useValue: mockClaseModelConstructor,
        },
      ],
    }).compile();

    service = module.get<ClasesService>(ClasesService);
    model = module.get<Model<Clase>>(getModelToken(Clase.name));
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('debe registrar una clase correctamente', async () => {
      const claseDto = {
        idClase: 'clase-001',
        idDocente: 'docente-123',
        materia: 'Matemáticas',
        fecha: new Date('2025-11-14'),
        horaInicio: '08:00',
        horaFin: '10:00',
      };

      const result = await service.create(claseDto);

      expect(model).toHaveBeenCalledWith(claseDto);
      expect(result).toHaveProperty('idClase', 'clase-001');
      expect(result).toHaveProperty('idDocente', 'docente-123');
      expect(result).toHaveProperty('materia', 'Matemáticas');
    });
  });

  describe('findTodayByDocente', () => {
    it('debe retornar solo las clases del día actual para un docente', async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const clasesHoy = [
        { ...mockClase, fecha: new Date() },
      ];

      const execMock = jest.fn().mockResolvedValue(clasesHoy);
      const findMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).find = findMock;

      const result = await service.findTodayByDocente('docente-123');

      expect(findMock).toHaveBeenCalled();
      expect(findMock.mock.calls[0][0]).toHaveProperty('idDocente', 'docente-123');
      expect(findMock.mock.calls[0][0]).toHaveProperty('fecha');
      expect(result).toEqual(clasesHoy);
    });

    it('debe aplicar el filtro de fecha correcto', async () => {
      const execMock = jest.fn().mockResolvedValue([]);
      const findMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).find = findMock;

      await service.findTodayByDocente('docente-123');

      const filterUsed = findMock.mock.calls[0][0];
      expect(filterUsed.fecha).toHaveProperty('$gte');
      expect(filterUsed.fecha).toHaveProperty('$lte');
    });
  });

  describe('findByDocente', () => {
    it('debe retornar todas las clases de un docente ordenadas por fecha', async () => {
      const clases = [
        { ...mockClase, fecha: new Date('2025-11-10') },
        { ...mockClase, fecha: new Date('2025-11-15') },
      ];

      const execMock = jest.fn().mockResolvedValue(clases);
      const sortMock = jest.fn().mockReturnValue({ exec: execMock });
      const findMock = jest.fn().mockReturnValue({ sort: sortMock });
      (model as any).find = findMock;

      const result = await service.findByDocente('docente-123');

      expect(findMock).toHaveBeenCalledWith({ idDocente: 'docente-123' });
      expect(sortMock).toHaveBeenCalledWith({ fecha: 1 });
      expect(result).toEqual(clases);
    });
  });

  describe('registerAsistencia', () => {
    it('debe marcar la asistencia de una clase como registrada', async () => {
      const claseActualizada = { ...mockClase, asistenciaRegistrada: true };

      const execMock = jest.fn().mockResolvedValue(claseActualizada);
      const findOneAndUpdateMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).findOneAndUpdate = findOneAndUpdateMock;

      const result = await service.registerAsistencia('clase-001');

      expect(findOneAndUpdateMock).toHaveBeenCalledWith(
        { idClase: 'clase-001' },
        { asistenciaRegistrada: true },
        { new: true }
      );
      expect(result).toBeDefined();
      expect(result!.asistenciaRegistrada).toBe(true);
    });
  });
});
