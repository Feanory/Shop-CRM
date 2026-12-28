import type {
  AskQuestionRequest,
  CreateSaleItem,
  CreateSaleRequest,
  CreateSaleReturnRequest,
  CreateStocktakeRequest,
  ItemMatch,
  NewProduct,
  NewSupplier,
  ProductListQuery,
  QuestionTurn,
  ReceiptListQuery,
  RecognizeInvoiceFile,
  RecognizeInvoiceRequest,
  SaveReceiptItem,
  SaveReceiptRequest,
  StocktakeListQuery,
  UpdateChannelSurchargeRequest,
  UpdateSaleChannelRequest,
} from '@crm/shared';
import type { CreateProductDto, InvoiceLineDto, ListProductsQueryDto } from '../products/products.dto.js';
import type { RecognizeFileDto, RecognizeInvoiceDto } from '../receipts/invoice-recognition/invoice-recognition.dto.js';
import type { ItemMatchDto, ListReceiptsQueryDto, ReceiptLineDto, SaveReceiptDto } from '../receipts/receipts.dto.js';
import type { AskQuestionDto, QuestionTurnDto } from '../report-questions/report-questions.dto.js';
import type { UpdateChannelSurchargeDto } from '../sales/channel-surcharge.dto.js';
import type { CreateSaleDto, CreateSaleReturnDto, SaleItemDto, UpdateSaleChannelDto } from '../sales/sales.dto.js';
import type { CreateStocktakeDto, ListStocktakesQueryDto } from '../stocktakes/stocktakes.dto.js';
import type { CreateSupplierDto } from '../suppliers/suppliers.dto.js';

/**
 * The DTO must take every request the shared type allows; gives the names of fields only one of them has.
 * `implements` would not do: it misses a forgotten optional field, which the ValidationPipe then drops silently.
 */
type Contract<Dto, Request extends Dto> = Exclude<keyof Dto, keyof Request> | Exclude<keyof Request, keyof Dto>;

type NoUnsharedFields<Contracts extends never[]> = Contracts;

/** The DTO field has a default value, so the request may leave it out. */
type WithDefault<Dto, Field extends keyof Dto> = Omit<Dto, Field> & Partial<Pick<Dto, Field>>;

/**
 * Type check only, no runtime code: `npm run typecheck` fails when a DTO and its shared type drift apart.
 * Field names are compared one level deep, so nested objects have their own line.
 */
export type RequestContracts = NoUnsharedFields<
  [
    Contract<CreateSaleDto, CreateSaleRequest>,
    Contract<SaleItemDto, CreateSaleItem>,
    Contract<CreateSaleReturnDto, CreateSaleReturnRequest>,
    Contract<UpdateSaleChannelDto, UpdateSaleChannelRequest>,
    Contract<UpdateChannelSurchargeDto, UpdateChannelSurchargeRequest>,
    Contract<CreateProductDto, NewProduct>,
    Contract<InvoiceLineDto, NonNullable<NewProduct['invoiceLine']>>,
    Contract<ListProductsQueryDto, ProductListQuery>,
    Contract<CreateSupplierDto, NewSupplier>,
    Contract<SaveReceiptDto, SaveReceiptRequest>,
    Contract<ReceiptLineDto, SaveReceiptItem>,
    Contract<ItemMatchDto, ItemMatch>,
    Contract<ListReceiptsQueryDto, ReceiptListQuery>,
    Contract<WithDefault<RecognizeInvoiceDto, 'delivery'>, RecognizeInvoiceRequest>,
    Contract<RecognizeFileDto, RecognizeInvoiceFile>,
    Contract<CreateStocktakeDto, CreateStocktakeRequest>,
    Contract<ListStocktakesQueryDto, StocktakeListQuery>,
    Contract<AskQuestionDto, AskQuestionRequest>,
    Contract<QuestionTurnDto, QuestionTurn>,
  ]
>;
