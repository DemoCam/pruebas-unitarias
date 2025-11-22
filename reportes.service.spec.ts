import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ReportesService } from '../reportes.service';
import { Asistencia } from '../../asistencias/asistencia.schema';
import { Docente } from '../../docentes/entities/docente.entity';
import { Curso } from '../../cursos/curso.schema';

const createMockResponse = (): any => ({
  setHeader: jest.fn(),
  send: jest.fn(),
  write: jest.fn(),
  end: jest.fn((cb?: any) => cb && cb()),
  on: jest.fn(),
  emit: jest.fn(),
  writable: true,
});

describe('ReportesService', () => {
  let service: ReportesService;
  let mockAsistenciaModel: any;

  beforeEach(async () => {
    mockAsistenciaModel = {
      find: jest.fn().mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([
          {
            docenteId: { nombre: 'Juan' },
            cursoId: { nombre: 'DS2' },
            fecha: new Date(),
            estado: 'Presente',
            horasDictadas: 2,
          },
        ]),
      }),
      aggregate: jest.fn().mockResolvedValue([
        {
          _id: 'doc1',
          nombreDocente: 'Juan',
          totalHoras: 10,
        },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportesService,
        { provide: getModelToken(Asistencia.name), useValue: mockAsistenciaModel },
        { provide: getModelToken(Docente.name), useValue: jest.fn() },
        { provide: getModelToken(Curso.name), useValue: jest.fn() },
      ],
    }).compile();

    service = module.get<ReportesService>(ReportesService);
    jest.clearAllMocks();
  });

  describe('generarReporteAsistencias', () => {
    it('debe generar Excel con filtros', async () => {
      const res = createMockResponse();

      await service.generarReporteAsistencias(res, 'doc1', '2025-11-01', '2025-11-30');

      expect(mockAsistenciaModel.find).toHaveBeenCalledWith({
        docenteId: 'doc1',
        fecha: { $gte: new Date('2025-11-01'), $lte: new Date('2025-11-30') },
      });
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    });
  });

  describe('generarReporteHorasPorDocente', () => {
    it('debe usar aggregate con lookup y filtros', async () => {
      const res = createMockResponse();

      await service.generarReporteHorasPorDocente(res, 'doc2', '2025-11-01');

      const pipeline = mockAsistenciaModel.aggregate.mock.calls[0][0];
      expect(pipeline).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ $match: expect.any(Object) }),
          expect.objectContaining({ $lookup: expect.any(Object) }),
          expect.objectContaining({ $group: expect.any(Object) }),
        ]),
      );
    });
  });

  describe('generarReporteHorasPorCurso', () => {
    it('debe generar reporte agregado por curso', async () => {
      const res = createMockResponse();

      await service.generarReporteHorasPorCurso(res, 'curso1');

      expect(mockAsistenciaModel.aggregate).toHaveBeenCalled();
      const pipeline = mockAsistenciaModel.aggregate.mock.calls[0][0];
      const matchStage = pipeline.find((s) => s.$match);
      expect(matchStage.$match).toEqual({ cursoId: 'curso1' });
    });
  });

  describe('generarReporteIncidencias', () => {
    it('debe filtrar solo ausencias/tardanzas', async () => {
      const res = createMockResponse();

      await service.generarReporteIncidencias(res, 'doc3');

      expect(mockAsistenciaModel.find).toHaveBeenCalledWith({
        estado: { $ne: 'Presente' },
        docenteId: 'doc3',
      });
    });
  });
});
