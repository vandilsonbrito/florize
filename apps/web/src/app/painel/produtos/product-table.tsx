import { Button } from '../../../components/button/button';
import { formatPrice } from '../../../lib/format-price';
import { Table, type TableProps } from '../../../components/table/table';
import { AvailabilitySwitch } from './availability-switch';
import type { ProductItem } from './products';
import styles from './products.module.css';

export function ProductTable({ products, canEdit }: { products: ProductItem[]; canEdit: boolean }) {
  const columns: TableProps<ProductItem>['columns'] = [
    { id: 'name', header: 'Produto', render: (product) => <Name {...product} /> },
    {
      id: 'price',
      header: 'Preço',
      align: 'end',
      width: '160px',
      render: (product) => formatPrice(product.priceCents),
    },
    {
      id: 'photos',
      header: 'Fotos',
      align: 'end',
      width: '120px',
      render: (product) => product.photoCount,
    },
    {
      id: 'sale',
      header: 'À venda',
      width: '180px',
      render: ({ id, name, isAvailable }) => (
        <AvailabilitySwitch id={id} name={name} isAvailable={isAvailable} />
      ),
    },
  ];
  if (canEdit) {
    columns.push({
      id: 'action',
      header: '',
      align: 'end',
      width: '100px',
      render: ({ id, name }) => (
        <Button href={`/painel/produtos/${id}`} variant="secondary" aria-label={`Editar ${name}`}>
          Editar
        </Button>
      ),
    });
  }

  return (
    <Table
      label="Produtos"
      minWidth={720}
      rows={products}
      getRowKey={(product) => product.id}
      columns={columns}
    />
  );
}

function Name({ name, photoUrl }: ProductItem) {
  return (
    <span className={styles.name}>
      {photoUrl ? (
        // Without a description: the name is beside it.
        // eslint-disable-next-line @next/next/no-img-element -- the address comes from the file storage
        <img className={styles.photo} src={photoUrl} alt="" loading="lazy" />
      ) : (
        <span className={styles.photo} />
      )}
      <span>{name}</span>
    </span>
  );
}
