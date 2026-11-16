/** Body of POST /api/suppliers and PATCH /api/suppliers/:id. */
export interface NewSupplier {
  name: string;
  phone: string | null;
  email: string | null;
  note: string | null;
}
