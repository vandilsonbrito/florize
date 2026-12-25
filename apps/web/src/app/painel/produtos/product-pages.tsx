'use client';

import { useRouter } from 'next/navigation';
import { Pagination } from '../../../components/pagination/pagination';
import { listAddress, type ListQuery } from './list-address';

export function ProductPages({ search, page, pageCount }: ListQuery & { pageCount: number }) {
  const router = useRouter();

  return (
    <Pagination
      page={page}
      pageCount={pageCount}
      onPageChange={(target) => router.push(listAddress({ search, page: target }))}
    />
  );
}
