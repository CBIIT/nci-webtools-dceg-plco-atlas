import React, { useState } from 'react';
import { Icon } from '../icon/icon';
import { LoadingOverlay } from '../loading-overlay/loading-overlay';
import './table.scss';

export const fieldValue = (row, field) =>
  field.split('.').reduce((value, key) => value?.[key], row);

export const paginationText = (singular = 'variant', plural = 'variants') => (
  from, to, size
) => size > 0 && (
  <span className="react-bootstrap-table-pagination-total ml-2 small text-muted">
    Showing&nbsp;
    {1 + to - from < size && `${from} to ${to} of `}
    {size.toLocaleString()} {size === 1 ? singular : plural}
  </span>
);

function Pagination({ options, page, sizePerPage, total, onChange }) {
  const last = Math.max(1, Math.ceil(total / sizePerPage));
  const start = Math.max(1, Math.min(page - 2, last - 4));
  const button = (label, target, icon) => (
    <li key={label} className={`page-item ${!icon && page === target ? 'active' : ''}`}>
      <button type="button" className="page-link d-flex align-items-center h-100"
        aria-label={String(label)} aria-current={!icon && page === target ? 'page' : undefined}
        onClick={() => target !== page && onChange(target, sizePerPage)}>
        {icon ? <Icon name={icon} width="16" height="12" /> : label}
      </button>
    </li>
  );
  return (
    <div className="row">
      <div className="col-md-6">
        <select className="form-control-sm" aria-label="Select a pagination size" value={sizePerPage}
          onChange={event => {
            const size = Number(event.target.value);
            onChange(Math.min(page, Math.max(1, Math.ceil(total / size))), size);
          }}>
          {options.sizePerPageList.map(size => <option key={size}>{size}</option>)}
        </select>
        {options.showTotal && options.paginationTotalRenderer(
          (page - 1) * sizePerPage + 1, Math.min(page * sizePerPage, total), total
        )}
      </div>
      <nav className="col-md-6" aria-label="Table pagination">
        <ul className="pagination justify-content-md-end">
          {page > 1 && button('first page', 1, 'angle-double-left')}
          {page > 1 && button('previous page', page - 1, 'angle-left')}
          {Array.from({ length: Math.min(last, 5) }, (_, i) => button(start + i, start + i))}
          {page < last && button('next page', page + 1, 'angle-right')}
          {page < last && button('last page', last, 'angle-double-right')}
        </ul>
      </nav>
    </div>
  );
}

export function Table({ columns, data, keyField, wrapperClasses = '', loading,
  pagination, defaultSorted, remote, onTableChange }) {
  const initialSort = defaultSorted?.[0] || {};
  const [localSort, setSort] = useState(initialSort);
  const [localPage, setPage] = useState(1);
  const [localSize, setSize] = useState(pagination?.sizePerPage ?? pagination?.sizePerPageList[0]);
  const { dataField: sortField, order: sortOrder } = remote ? initialSort : localSort;
  const sizePerPage = remote ? pagination.sizePerPage : localSize;
  const total = remote ? pagination.totalSize : data.length;
  const page = remote ? pagination.page :
    pagination ? Math.min(localPage, Math.max(1, Math.ceil(total / sizePerPage))) : 1;
  const changePage = (page, sizePerPage) => {
    if (remote) onTableChange('pagination', { page, sizePerPage, sortField, sortOrder });
    else {
      setPage(page);
      setSize(sizePerPage);
    }
  };
  const changeSort = field => {
    const order = sortField === field && sortOrder === 'desc' ? 'asc' : 'desc';
    if (remote) onTableChange('sort', { page, sizePerPage, sortField: field, sortOrder: order });
    else setSort({ dataField: field, order });
  };

  const visible = columns.filter(column => !column.hidden);
  let rows = data;
  if (!remote && visible.some(column => column.dataField === sortField)) {
    rows = [...data].sort((a, b) => {
      const left = fieldValue(a, sortField) ?? '';
      const right = fieldValue(b, sortField) ?? '';
      const cmp = typeof left === 'string' ? left.localeCompare(right) :
        left < right ? -1 : left > right ? 1 : 0;
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }
  if (!remote && pagination) rows = rows.slice((page - 1) * sizePerPage, page * sizePerPage);

  return (
    <>
      <div className={`react-bootstrap-table position-relative ${wrapperClasses}`}>
        <LoadingOverlay active={loading} />
        <table className="table table-sm table-striped table-hover table-borderless">
          <thead><tr>{visible.map(col => (
            <th key={col.dataField} scope="col" style={col.headerStyle} className={col.headerClasses}
              title={col.headerTitle?.()} aria-sort={col.dataField === sortField ?
                (sortOrder === 'asc' ? 'ascending' : 'descending') : undefined}>
              {col.sort ? (
                <button type="button" className="table-sort" onClick={() => changeSort(col.dataField)}>
                  {col.text}
                  <img className="ml-1" src={`assets/icons/sort${col.dataField !== sortField ? '' :
                    sortOrder === 'asc' ? '-up' : '-down'}.svg`} alt="" width="10" height="16" />
                </button>
              ) : col.text}
            </th>
          ))}</tr></thead>
          <tbody>{rows.length ? rows.map((row, i) => (
            <tr key={row[keyField] ?? i}>{visible.map(col => {
              const value = fieldValue(row, col.dataField);
              const title = typeof col.title === 'function' ? col.title(value, row) :
                col.title ? value : undefined;
              return <td key={col.dataField} className={col.classes} title={title}>
                {col.formatter ? col.formatter(value, row) : value}
              </td>;
            })}</tr>
          )) : <tr><td colSpan={visible.length} className="text-center align-middle" style={{ height: 60 }}>
            No data
          </td></tr>}</tbody>
        </table>
      </div>
      {pagination && <Pagination options={pagination} page={page} sizePerPage={sizePerPage}
        total={total} onChange={changePage} />}
    </>
  );
}
