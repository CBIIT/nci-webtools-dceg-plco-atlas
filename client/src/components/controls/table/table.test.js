import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Table } from './table';

const columns = [
  { dataField: 'id', text: 'ID', hidden: true },
  { dataField: 'phenotype.name', text: 'Phenotype' },
  {
    dataField: 'score',
    text: 'Score',
    sort: true,
    formatter: n => n.toFixed(2)
  }
];
const data = [
  { id: 1, phenotype: { name: 'Height' }, score: 2 },
  { id: 2, phenotype: { name: 'Weight' }, score: 5 },
  { id: 3, phenotype: { name: 'BMI' }, score: 3 }
];

const rows = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row =>
      within(row)
        .getAllByRole('cell')
        .map(cell => cell.textContent)
    );

it('formats visible fields and sorts all local results before paging', () => {
  render(
    <Table
      keyField="id"
      columns={columns}
      data={data}
      pagination={{ sizePerPage: 2, sizePerPageList: [2, 5] }}
    />
  );
  expect(
    screen.getAllByRole('columnheader').map(th => th.textContent)
  ).toEqual(['Phenotype', 'Score']);
  expect(rows()).toEqual([
    ['Height', '2.00'],
    ['Weight', '5.00']
  ]);

  fireEvent.click(screen.getByRole('button', { name: /score/i }));
  expect(rows()).toEqual([
    ['Weight', '5.00'],
    ['BMI', '3.00']
  ]);
  fireEvent.click(screen.getByRole('button', { name: /next page/i }));
  expect(rows()).toEqual([['Height', '2.00']]);
  fireEvent.click(screen.getByRole('button', { name: /score/i }));
  expect(rows()).toEqual([['Weight', '5.00']]);
});

it('requests changes for remote tables without sorting or slicing the supplied server page', () => {
  const onTableChange = vi.fn();
  render(
    <Table
      remote
      keyField="id"
      columns={columns}
      data={data.slice(1)}
      defaultSorted={[{ dataField: 'score', order: 'asc' }]}
      pagination={{
        page: 2,
        sizePerPage: 2,
        totalSize: 8,
        sizePerPageList: [2, 5]
      }}
      onTableChange={onTableChange}
    />
  );
  expect(rows()).toEqual([
    ['Weight', '5.00'],
    ['BMI', '3.00']
  ]);
  fireEvent.click(screen.getByRole('button', { name: /next page/i }));
  expect(onTableChange).toHaveBeenLastCalledWith(
    'pagination',
    expect.objectContaining({
      page: 3,
      sizePerPage: 2,
      sortField: 'score',
      sortOrder: 'asc'
    })
  );
  fireEvent.click(screen.getByRole('button', { name: /score/i }));
  expect(onTableChange).toHaveBeenLastCalledWith(
    'sort',
    expect.objectContaining({
      page: 2,
      sizePerPage: 2,
      sortField: 'score',
      sortOrder: 'desc'
    })
  );
});
