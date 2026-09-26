import { Type } from 'class-transformer';
import { IsInt, IsString, Min, ValidateNested } from 'class-validator';

import { ValidationFailedError } from '../exceptions';
import { createValidationPipe } from './validation.pipe';

class LineDto {
  @IsInt() @Min(1) qty!: number;
}

class OrderDto {
  @IsString() reference!: string;
  @ValidateNested({ each: true }) @Type(() => LineDto) lines!: LineDto[];
}

describe('createValidationPipe', () => {
  const pipe = createValidationPipe();
  const meta = { type: 'body' as const, metatype: OrderDto };

  it('returns a DTO instance for valid input', async () => {
    await expect(pipe.transform({ reference: 'A-1', lines: [{ qty: 2 }] }, meta)).resolves.toBeInstanceOf(OrderDto);
  });

  it('reports nested and unknown fields as ValidationFailedError details', async () => {
    const error: unknown = await pipe
      .transform({ reference: 1, lines: [{ qty: 0 }], admin: true }, meta)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationFailedError);
    expect((error as ValidationFailedError).details).toEqual(
      expect.arrayContaining([
        { field: 'reference', messages: ['reference must be a string'] },
        { field: 'lines.0.qty', messages: ['qty must not be less than 1'] },
        { field: 'admin', messages: ['property admin should not exist'] },
      ]),
    );
  });
});
