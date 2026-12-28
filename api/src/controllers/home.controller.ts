import { HomeDto, HomeReceiptDto, HomeWebhookDto, HttpErrorDto } from 'dto';
import { Body, Delete, Get, HttpCode, JsonController, Post, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toHomeDto } from '@mappers';
import { homeService } from '@services';

/** Home Assistant, which can show the timers on a phone and ring when they end (C3, ADR 0024). */
@JsonController('/home')
export class HomeController {
  /**
   * @returns whether it is connected.
   */
  @Get()
  @OpenAPI({
    summary: 'Whether Home Assistant is connected',
    description: 'It says nothing of the address: whoever knows it can write to Home Assistant.',
  })
  @ResponseSchema(HomeDto, { description: 'Whether it is.' })
  async read(): Promise<HomeDto> {
    return toHomeDto(await homeService.isConnected());
  }

  /**
   * @param webhook - where it hears of the timers.
   */
  @Put()
  @HttpCode(204)
  @OpenAPI({
    summary: 'Connects Home Assistant',
    description:
      'The `webhook` is the address of a webhook of it, which starts the automation in docs/home-assistant.md. The api ' +
      'tells it that it is connected, and keeps the address only when the receipt comes back in five seconds: without ' +
      'it, the answer is a 400 and nothing changes. The one connected before gives way.',
  })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'It is not a webhook’s, or nobody answers from it.' })
  async connect(@Body() { webhook }: HomeWebhookDto): Promise<void> {
    await homeService.connect(webhook);
  }

  /** Disconnects it. */
  @Delete()
  @HttpCode(204)
  @OpenAPI({
    summary: 'Disconnects Home Assistant',
    description:
      'The api forgets the address, and the notifications ring by themselves. When there is none, nothing changes.',
  })
  async disconnect(): Promise<void> {
    await homeService.disconnect();
  }

  /**
   * @param receipt - what came with an event.
   */
  @Post('/receipts')
  @HttpCode(204)
  @OpenAPI({
    summary: 'Takes a receipt from Home Assistant',
    description:
      'Its automation sends back the `receipt` of an event once it has done what the event asks for. Nobody can guess ' +
      'one, and each is good for five seconds.',
  })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'Nothing waits for it: it comes too late.' })
  receive(@Body() { receipt }: HomeReceiptDto): void {
    homeService.receive(receipt);
  }
}
