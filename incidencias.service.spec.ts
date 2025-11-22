import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { IncidenciasService } from '../incidencias.service';
import { Incidencia } from '../incidencia.schema';
import { Model } from 'mongoose';

describe('IncidenciasService', () => {
  let service: IncidenciasService;
  let model: Model<Incidencia>;

  const mockIncidencia = {
    idDocente: 'docente-123',
    idClase: 'clase-001',
    descripcion: 'Problema con el proyector',
    fechaReporte: new Date('2025-11-14'),
    estado: 'pendiente',
  };

  beforeEach(async () => {
    const mockIncidenciaModelConstructor = jest.fn().mockImplementation((dto) => ({
      ...dto,
      save: jest.fn().mockResolvedValue({ ...dto, _id: 'mock-id' }),
    }));

    mockIncidenciaModelConstructor.find = jest.fn();
    mockIncidenciaModelConstructor.findByIdAndUpdate = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IncidenciasService,
        {
          provide: getModelToken(Incidencia.name),
          useValue: mockIncidenciaModelConstructor,
        },
      ],
    }).compile();

    service = module.get<IncidenciasService>(IncidenciasService);
    model = module.get<Model<Incidencia>>(getModelToken(Incidencia.name));
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('debe registrar una incidencia correctamente', async () => {
      const incidenciaDto = {
        idDocente: 'docente-123',
        idClase: 'clase-001',
        descripcion: 'Problema con el proyector',
      };

      const result = await service.create(incidenciaDto);

      expect(model).toHaveBeenCalledWith(incidenciaDto);
      expect(result).toHaveProperty('descripcion', 'Problema con el proyector');
      expect(result).toHaveProperty('idDocente', 'docente-123');
      expect(result).toHaveProperty('idClase', 'clase-001');
    });

    it('debe guardar los datos principales de la incidencia', async () => {
      const incidenciaDto = {
        idDocente: 'docente-456',
        idClase: 'clase-002',
        descripcion: 'Estudiantes llegaron tarde',
      };

      const result = await service.create(incidenciaDto);

      expect(result).toHaveProperty('idDocente', 'docente-456');
      expect(result).toHaveProperty('idClase', 'clase-002');
      expect(result).toHaveProperty('descripcion');
    });
  });

  describe('findByDocente', () => {
    it('debe retornar todas las incidencias de un docente', async () => {
      const incidencias = [
        mockIncidencia,
        { ...mockIncidencia, descripcion: 'Otra incidencia' },
      ];

      const execMock = jest.fn().mockResolvedValue(incidencias);
      const findMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).find = findMock;

      const result = await service.findByDocente('docente-123');

      expect(findMock).toHaveBeenCalledWith({ idDocente: 'docente-123' });
      expect(result).toEqual(incidencias);
      expect(result).toHaveLength(2);
    });
  });

  describe('findAll', () => {
    it('debe retornar todas las incidencias registradas', async () => {
      const incidencias = [mockIncidencia];

      const execMock = jest.fn().mockResolvedValue(incidencias);
      const findMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).find = findMock;

      const result = await service.findAll();

      expect(findMock).toHaveBeenCalled();
      expect(result).toEqual(incidencias);
    });
  });

  describe('updateEstado', () => {
    it('debe actualizar el estado de una incidencia', async () => {
      const incidenciaActualizada = { ...mockIncidencia, estado: 'resuelta' };

      const execMock = jest.fn().mockResolvedValue(incidenciaActualizada);
      const findByIdAndUpdateMock = jest.fn().mockReturnValue({ exec: execMock });
      (model as any).findByIdAndUpdate = findByIdAndUpdateMock;

      const result = await service.updateEstado('mock-id', 'resuelta');

      expect(findByIdAndUpdateMock).toHaveBeenCalledWith(
        'mock-id',
        { estado: 'resuelta' },
        { new: true }
      );
      expect(result).toBeDefined();
      expect(result!.estado).toBe('resuelta');
    });
  });
});
