import { inject } from '@angular/core';
import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { OperationTypeNode } from 'graphql';
import { HttpLink } from 'apollo-angular/http';
import { enlacePersistidas } from './persistidas';
import { Suscripciones } from './suscripciones';

export function opcionesApollo(): ApolloClient.Options {
  return {
    cache: new InMemoryCache(),
    link: ApolloLink.from([
      enlacePersistidas(),
      ApolloLink.split(
        ({ operationType }) => operationType === OperationTypeNode.SUBSCRIPTION,
        inject(Suscripciones).enlace,
        inject(HttpLink).create({ uri: '/graphql' }),
      ),
    ]),
  };
}
