import { HttpErrorDto, PushDeviceDto, PushKeyDto } from 'dto';
import { Body, Get, HttpCode, JsonController, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toPushKeyDto } from '@mappers';
import { pushService } from '@services';

/** How a phone or a computer asks for the notifications (C3, ADR 0022). */
@JsonController('/push')
export class PushController {
  /**
   * @returns the api's public key.
   */
  @Get('/key')
  @OpenAPI({
    summary: 'The key to ask for the notifications with',
    description:
      'What `PushManager.subscribe()` takes as `applicationServerKey`. It never changes: a device takes the ' +
      'notifications signed with the key it asked with.',
  })
  @ResponseSchema(PushKeyDto, { description: 'The key.' })
  async key(): Promise<PushKeyDto> {
    return toPushKeyDto(await pushService.publicKey());
  }

  /**
   * @param device - what the browser gave for it.
   */
  @Put('/device')
  @HttpCode(204)
  @OpenAPI({
    summary: 'Remembers a device that wants the notifications',
    description:
      'The device sends its `PushSubscription`, and may send it again at any time: it is there once. The `endpoint` has ' +
      'to be on the push service of a browser. When that service says the device is gone, as after the notifications ' +
      'are turned off in its settings, the api forgets it by itself.',
  })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'A value is wrong.' })
  async addDevice(@Body() { endpoint, p256dh, auth, origin }: PushDeviceDto): Promise<void> {
    await pushService.addDevice({ endpoint, p256dh, auth, origin });
  }
}
